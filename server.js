const http = require("node:http");
const fsSync = require("node:fs");
const fs = require("node:fs/promises");
const path = require("node:path");
const { generateReply, isConfigured } = require("./backend/ai-provider");
const conversation = require("./backend/conversation-service");

function loadLocalEnvironment() {
    const envPath = path.join(__dirname, ".env");
    if (!fsSync.existsSync(envPath)) return;
    for (const line of fsSync.readFileSync(envPath, "utf8").split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (!match || process.env[match[1]] !== undefined) continue;
        process.env[match[1]] = match[2].replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
    }
}

loadLocalEnvironment();

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGE_LENGTH = Number(process.env.MAX_INPUT_LENGTH) || 1500;
const MAX_HISTORY = Number(process.env.MAX_HISTORY_MESSAGES) || 12;
const RATE_WINDOW = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000;
const RATE_MAX = Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 10;
const clientRequests = new Map();

const STATIC_FILES = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/styles.css": ["styles.css", "text/css; charset=utf-8"],
    "/script.js": ["script.js", "text/javascript; charset=utf-8"],
    "/chatbot.css": ["chatbot.css", "text/css; charset=utf-8"],
    "/chatbot.js": ["chatbot.js", "text/javascript; charset=utf-8"],
    "/chatbot.html": ["chatbot.html", "text/html; charset=utf-8"],
    "/dashboard.html": ["dashboard.html", "text/html; charset=utf-8"]
};

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
    });
    response.end(JSON.stringify(data));
}

async function readJsonBody(request) {
    let body = "";
    for await (const chunk of request) {
        body += chunk;
        if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
            const error = new Error("Request body is too large.");
            error.statusCode = 413;
            throw error;
        }
    }
    try {
        return JSON.parse(body);
    } catch {
        const error = new Error("Send a valid JSON request.");
        error.statusCode = 400;
        throw error;
    }
}

function isRateLimited(address) {
    const now = Date.now();
    const entry = clientRequests.get(address) || { count: 0, resetAt: now + RATE_WINDOW };
    if (now >= entry.resetAt) {
        entry.count = 0;
        entry.resetAt = now + RATE_WINDOW;
    }
    entry.count++;
    clientRequests.set(address, entry);
    return entry.count > RATE_MAX;
}

async function loadPrompt() {
    const [knowledge, promptTemplate] = await Promise.all([
        fs.readFile(path.join(__dirname, "knowledge.txt"), "utf8").catch(() => ""),
        fs.readFile(path.join(__dirname, "system-prompt.txt"), "utf8")
    ]);
    if (!knowledge.trim()) {
        const error = new Error("The website knowledge base is unavailable.");
        error.code = "KNOWLEDGE_UNAVAILABLE";
        throw error;
    }
    return promptTemplate.replace("{{WEBSITE_KNOWLEDGE}}", knowledge);
}

async function handleChat(request, response) {
    let payload;
    try {
        payload = await readJsonBody(request);
    } catch (error) {
        sendJson(response, error.statusCode || 400, { success: false, error: error.message, code: "INVALID_REQUEST" });
        return;
    }

    const message = typeof payload.message === "string" ? payload.message.trim() : "";
    if (!message || message.length > MAX_MESSAGE_LENGTH) {
        sendJson(response, 400, {
            success: false,
            error: `Please enter a message of up to ${MAX_MESSAGE_LENGTH} characters.`,
            code: "INVALID_MESSAGE"
        });
        return;
    }

    if (isRateLimited(request.socket.remoteAddress || "unknown")) {
        sendJson(response, 429, {
            success: false,
            error: "Too many messages. Please wait a moment and try again.",
            code: "RATE_LIMITED"
        });
        return;
    }

    const session = conversation.getSession(payload.conversationId);
    try {
        const systemPrompt = await loadPrompt();
        const history = conversation.boundedHistory(session, MAX_HISTORY).map(item => ({
            role: item.role,
            content: item.content
        }));

        const reply = await generateReply({
            systemPrompt,
            messages: history,
            userMessage: message
        });

        session.messages.push({ role: "user", content: message });
        session.messages.push({ role: "assistant", content: reply });
        if (session.messages.length > MAX_HISTORY * 2) {
            session.messages = session.messages.slice(-MAX_HISTORY * 2);
        }

        sendJson(response, 200, {
            success: true,
            reply,
            sources: [],
            conversationId: session.id
        });
    } catch (error) {
        const codes = new Set([
            "SERVICE_UNAVAILABLE",
            "RATE_LIMITED",
            "REQUEST_TIMEOUT",
            "EMPTY_RESPONSE",
            "KNOWLEDGE_UNAVAILABLE",
            "AI_PROVIDER_CONFIGURATION_ERROR"
        ]);
        sendJson(response, codes.has(error.code) ? 503 : 502, {
            success: false,
            error: error.message,
            code: error.code || "AI_REQUEST_FAILED"
        });
    }
}

async function handleRequest(request, response) {
    const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);

    if (requestUrl.pathname === "/api/status") {
        sendJson(response, 200, {
            available: isConfigured(),
            knowledgeAvailable: await fs.access(path.join(__dirname, "knowledge.txt")).then(() => true).catch(() => false)
        });
        return;
    }

    if (requestUrl.pathname === "/api/chat/clear" && request.method === "POST") {
        let payload;
        try {
            payload = await readJsonBody(request);
        } catch {
            sendJson(response, 400, { success: false, error: "Send a valid JSON request.", code: "INVALID_REQUEST" });
            return;
        }
        conversation.clearSession(payload.conversationId);
        sendJson(response, 200, { success: true, conversationId: null });
        return;
    }

    if (requestUrl.pathname === "/api/chat") {
        if (request.method !== "POST") {
            response.writeHead(405, { "Allow": "POST" });
            response.end("Method Not Allowed");
            return;
        }
        await handleChat(request, response);
        return;
    }

    const file = STATIC_FILES[requestUrl.pathname];
    if (request.method !== "GET" || !file) {
        response.writeHead(404);
        response.end("Not Found");
        return;
    }

    try {
        const contents = await fs.readFile(path.join(__dirname, file[0]));
        response.writeHead(200, {
            "Content-Type": file[1],
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-cache, no-store, must-revalidate"
        });
        response.end(contents);
    } catch {
        response.writeHead(500);
        response.end("Could not load the website.");
    }
}

http.createServer((request, response) => {
    handleRequest(request, response).catch(error => {
        if (!response.headersSent) {
            sendJson(response, 500, { success: false, error: "An unexpected server error occurred.", code: "INTERNAL_ERROR" });
        } else {
            response.destroy();
        }
    });
}).listen(PORT, HOST, () => {
    console.log(`CyberSafe website is running at http://${HOST}:${PORT}`);
});
