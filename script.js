
// =================================
// CYBER SAFETY QUIZ
// =================================

const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");

if (navToggle && navLinks) {
    navToggle.addEventListener("click", function() {
        const isOpen = navLinks.classList.toggle("is-open");
        navToggle.classList.toggle("is-open", isOpen);
        navToggle.setAttribute("aria-expanded", String(isOpen));
        navToggle.setAttribute(
            "aria-label",
            isOpen ? "Close navigation menu" : "Open navigation menu"
        );
    });

    navLinks.querySelectorAll("a").forEach(function(link) {
        link.addEventListener("click", function() {
            navLinks.classList.remove("is-open");
            navToggle.classList.remove("is-open");
            navToggle.setAttribute("aria-expanded", "false");
            navToggle.setAttribute("aria-label", "Open navigation menu");
        });
    });

    window.addEventListener("resize", function() {
        if (window.innerWidth > 950) {
            navLinks.classList.remove("is-open");
            navToggle.classList.remove("is-open");
            navToggle.setAttribute("aria-expanded", "false");
            navToggle.setAttribute("aria-label", "Open navigation menu");
        }
    });
}

const themeToggle = document.querySelector(".theme-toggle");

if (themeToggle) {
    const savedTheme = localStorage.getItem("cybersafe-theme");
    if (savedTheme === "light") {
        document.body.classList.add("light-theme");
        themeToggle.querySelector("span").textContent = "☾";
        themeToggle.setAttribute("aria-label", "Switch to dark mode");
    }

    themeToggle.addEventListener("click", function() {
        const isLight = document.body.classList.toggle("light-theme");
        localStorage.setItem("cybersafe-theme", isLight ? "light" : "dark");
        themeToggle.querySelector("span").textContent = isLight ? "☾" : "☀";
        themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
    });
}

const sectionLinks = Array.from(document.querySelectorAll(".nav-links a"));
const observedSections = sectionLinks
    .map(link => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

if ("IntersectionObserver" in window && observedSections.length) {
    const sectionObserver = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
            if (!entry.isIntersecting) return;
            sectionLinks.forEach(function(link) {
                link.classList.toggle(
                    "active",
                    link.getAttribute("href") === `#${entry.target.id}`
                );
            });
        });
    }, { rootMargin: "-35% 0px -55%", threshold: 0 });

    observedSections.forEach(section => sectionObserver.observe(section));
}

const questions = [
    {
        question: "What should you do if you receive a suspicious link?",
        options: [
            "Open it immediately",
            "Avoid opening it",
            "Share it with friends"
        ],
        answer: 1
    },

    {
        question: "Which is an example of a strong password?",
        options: [
            "123456",
            "password",
            "A long and unique password"
        ],
        answer: 2
    },

    {
        question: "What should you do if someone bullies you online?",
        options: [
            "Reply with rude comments",
            "Report it and tell a trusted adult",
            "Share your password"
        ],
        answer: 1
    }
];

// Quiz elements
const quizQuestion = document.getElementById("quiz-question");
const quizOptions = document.getElementById("quiz-options");
const quizResult = document.getElementById("quiz-result");
const quizProgress = document.getElementById("quiz-progress");
const nextButton = document.getElementById("next-question");

// Quiz variables
let currentQuestion = 0;
let score = 0;
let answered = false;
let quizFinished = false;

// Display a question
function showQuestion() {

    answered = false;
    quizFinished = false;

    const current = questions[currentQuestion];

    quizQuestion.textContent = current.question;

    quizProgress.textContent =
        `Question ${currentQuestion + 1} of ${questions.length}`;

    quizResult.textContent = "";

    nextButton.hidden = true;

    quizOptions.innerHTML = "";

    current.options.forEach(function(option, index) {

        const button = document.createElement("button");

        button.className = "quiz-option";
        button.textContent = option;

        button.addEventListener("click", function() {
            checkAnswer(index, button);
        });

        quizOptions.appendChild(button);

    });

}

// Check the selected answer
function checkAnswer(selectedIndex, selectedButton) {

    if (answered) {
        return;
    }

    answered = true;

    const correctAnswer = questions[currentQuestion].answer;

    const allOptions =
        quizOptions.querySelectorAll(".quiz-option");

    allOptions.forEach(function(button) {
        button.disabled = true;
    });

    if (selectedIndex === correctAnswer) {

        score++;

        quizResult.textContent =
            "Correct! Great job. You made a safe choice.";

        selectedButton.style.borderColor = "#00ff99";
        selectedButton.style.background = "#10352d";

    } else {

        quizResult.textContent =
            "Not quite! Review the safety advice and try the next question.";

        selectedButton.style.borderColor = "#ff5555";
        selectedButton.style.background = "#351820";

        allOptions[correctAnswer].style.borderColor = "#00ff99";
    }

    if (currentQuestion === questions.length - 1) {

        nextButton.textContent = "See Final Score";

    } else {

        nextButton.textContent = "Next Question →";

    }

    nextButton.hidden = false;

}

// Move to the next question
nextButton.addEventListener("click", function() {

    if (quizFinished) {
        restartQuiz();
        return;
    }

    currentQuestion++;

    if (currentQuestion < questions.length) {

        showQuestion();

    } else {

        showFinalScore();

    }

});

// Display final score
function showFinalScore() {
    quizFinished = true;

    quizProgress.textContent = "Quiz Completed!";

    quizQuestion.textContent =
        "You have completed the Cyber Safety Quiz!";

    quizOptions.innerHTML = "";

    quizResult.textContent =
        `Your Final Score: ${score} out of ${questions.length}`;

    nextButton.textContent = "Try Again";

    nextButton.hidden = false;

}

// Restart the quiz
function restartQuiz() {

    currentQuestion = 0;
    score = 0;
    quizFinished = false;

    showQuestion();

}

// Start the quiz
showQuestion();

// =================================
// CYBER SAFETY CHAT ASSISTANT
// =================================
