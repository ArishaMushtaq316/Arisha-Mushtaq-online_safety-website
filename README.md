# CyberSafe AI Website

CyberSafe is a static, responsive cybersecurity learning website for students.
It includes a floating AI assistant and a full-page assistant at `chatbot.html`.

## Stack

- HTML, CSS, and browser JavaScript
- Node.js 20+ backend
- Google Gemini or OpenAI generative AI API
- Netlify static hosting and serverless functions
- Session-based, in-memory conversation history

## Setup

```powershell
cd "C:\Users\User\Desktop\stay_safe_online"
npm install
copy .env.example .env
npm run knowledge
npm start
```

Open `http://127.0.0.1:3000`.

## Configure the AI provider

Add a private API key for either supported provider to `.env`. Gemini is selected
automatically when `GEMINI_API_KEY` is present; otherwise the backend uses OpenAI.

```text
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

Alternatively, configure `OPENAI_API_KEY` and optionally `OPENAI_MODEL`. You may
set `AI_PROVIDER=gemini` or `AI_PROVIDER=openai` to select a provider explicitly.
Never place a key in HTML or browser JavaScript. Model availability and billing
depend on the provider account.

## Knowledge base

Run `npm run knowledge` after changing public website content.
The script extracts `index.html`, preserves `knowledge.manual.txt`, and writes
`knowledge.txt`. Only add verified public information to the manual file.

`system-prompt.txt` is separate from website content and contains the chatbot rules.

## Deploy to Netlify

The repository publishes static files from `.` and exposes the chat function.
In Netlify Site configuration > Environment variables, add the provider key and
matching model setting, plus optional limits and timeout values.

Do not upload `.env`. Configure HTTPS, provider spending limits, and API quotas in
the provider and hosting dashboards.

## Conversation flow

Browser → `/api/chat` → backend validation → knowledge and system prompt →
bounded session history → configured AI provider → generated response → safe frontend rendering.

The floating and full-page interfaces share browser session state and server conversation ID.
Conversations are temporary and are not stored permanently.

## Testing

```powershell
npm test
node --check script.js
node --check chatbot.js
```

For live AI testing, configure `GEMINI_API_KEY` or `OPENAI_API_KEY`, start the
server, open the site, and ask about actual website sections. Missing credentials
return a service unavailable error rather than a fake AI response.
