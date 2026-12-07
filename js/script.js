const MAX_FILE_SIZE = 5 * 1024 * 1024;

function setMessage(element, text, success = false) {
    if (!element) return;
    element.textContent = text;
    element.className = success ? "success-msg" : "error-msg";
}

function hasTooLargeFile(input) {
    return Array.from(input?.files || []).some((file) => file.size > MAX_FILE_SIZE);
}

function setThemeCookie(theme) {
    document.cookie = `theme=${theme}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

const themeBtn = document.getElementById("theme-btn");

function setDark() {
    document.body.classList.add("dark");
    setThemeCookie("dark");
    themeBtn.textContent = "☀️";
    themeBtn.removeEventListener("click", setDark);
    themeBtn.addEventListener("click", setLight);
}

function setLight() {
    document.body.classList.remove("dark");
    setThemeCookie("light");
    themeBtn.textContent = "🌙";
    themeBtn.removeEventListener("click", setLight);
    themeBtn.addEventListener("click", setDark);
}

if (themeBtn) {
    if (document.body.classList.contains("dark")) {
        themeBtn.textContent = "☀️";
        themeBtn.addEventListener("click", setLight);
    } else {
        themeBtn.addEventListener("click", setDark);
    }
}

const authLink = document.getElementById("auth-link");
if (authLink?.dataset.user) {
    authLink.addEventListener("click", (event) => {
        event.preventDefault();
        if (window.confirm("Log out?")) {
            document.getElementById("logout-form").submit();
        }
    });
}

const searchInput = document.getElementById("search-input");
if (searchInput) {
    searchInput.addEventListener("input", () => {
        const text = searchInput.value.trim().toLowerCase();
        document.querySelectorAll(".thread-card").forEach((card) => {
            const title = card.querySelector("h2 a")?.textContent.toLowerCase() ?? "";
            card.style.display = title.includes(text) ? "flex" : "none";
        });
    });
}

const loginForm = document.getElementById("login-form");
if (loginForm) {
    const loginInput = document.getElementById("login");
    const passwordInput = document.getElementById("password");
    const message = document.getElementById("login-message");
    const authTitle = document.getElementById("auth-title");
    const toggleAuthMode = document.getElementById("toggle-auth-mode");
    const submitButton = loginForm.querySelector("button[type='submit']");
    let registerMode = false;

    function switchMode() {
        registerMode = !registerMode;
        loginForm.action = registerMode ? "/register" : "/login";
        authTitle.textContent = registerMode ? "Register" : "Login";
        submitButton.textContent = registerMode ? "Register" : "Login";
        passwordInput.autocomplete = registerMode ? "new-password" : "current-password";
        passwordInput.minLength = registerMode ? 6 : 5;
        toggleAuthMode.textContent = registerMode ? "Login instead" : "Register instead";
        toggleAuthMode.setAttribute("aria-pressed", String(registerMode));
        passwordInput.value = "";
    }

    toggleAuthMode.addEventListener("click", () => {
        switchMode();
        setMessage(message, "");
    });

    if (new URLSearchParams(window.location.search).get("mode") === "register") {
        switchMode();
    }

    loginInput.addEventListener("blur", () => {
        const login = loginInput.value.trim();
        if (login && !/^[a-zA-Z0-9][\w.-]{2,49}$/.test(login)) {
            setMessage(message, "Login must contain 3-50 letters, digits, dots, dashes or underscores.");
        }
    });

    loginForm.addEventListener("submit", (event) => {
        const login = loginInput.value.trim();
        const password = passwordInput.value;
        if (!/^[a-zA-Z0-9][\w.-]{2,49}$/.test(login)) {
            event.preventDefault();
            setMessage(message, "Login must contain 3-50 letters, digits, dots, dashes or underscores.");
        } else if (registerMode && (password.length < 6 || password.length > 128)) {
            event.preventDefault();
            setMessage(message, "Password must contain 6-128 characters.");
        } else if (!password) {
            event.preventDefault();
            setMessage(message, "Enter your password.");
        }
    });
}

const threadForm = document.getElementById("thread-form");
if (threadForm) {
    const textInput = document.getElementById("thread-text");
    const textCount = document.getElementById("thread-text-count");
    const message = document.getElementById("thread-message");
    textInput.addEventListener("input", () => {
        textCount.textContent = String(textInput.value.length);
    });

    threadForm.addEventListener("submit", (event) => {
        const title = document.getElementById("thread-title").value.trim();
        const text = textInput.value.trim();
        if (!title || !text) {
            event.preventDefault();
            setMessage(message, "Title and text are required.");
        } else if (text.length > 2500) {
            event.preventDefault();
            setMessage(message, "Thread text must not exceed 2500 characters.");
        } else if (hasTooLargeFile(document.getElementById("thread-media"))) {
            event.preventDefault();
            setMessage(message, "Multimedia file must not exceed 5 MB.");
        }
    });
}

const commentForm = document.getElementById("comment-form");
if (commentForm) {
    const commentText = document.getElementById("comment-text");
    const commentMedia = document.getElementById("comment-media");
    const commentAttachment = document.getElementById("comment-attachment");
    const commentAttachmentName = document.getElementById("comment-attachment-name");
    const message = document.getElementById("comment-message");

    function clearAttachment() {
        commentMedia.value = "";
        commentAttachment.hidden = true;
        commentAttachmentName.textContent = "";
    }

    commentMedia.addEventListener("change", () => {
        if (hasTooLargeFile(commentMedia)) {
            clearAttachment();
            setMessage(message, "The multimedia file must not exceed 5 MB.");
            return;
        }
        const files = Array.from(commentMedia.files);
        commentAttachmentName.textContent = files.map((file) => file.name).join(", ");
        commentAttachment.hidden = files.length === 0;
    });

    document.getElementById("comment-remove-media").addEventListener("click", clearAttachment);
    document.getElementById("comment-cancel").addEventListener("click", () => {
        commentText.value = "";
        clearAttachment();
        setMessage(message, "");
    });

    commentForm.addEventListener("submit", (event) => {
        if (!commentText.value.trim() && commentMedia.files.length === 0) {
            event.preventDefault();
            setMessage(message, "Write something or attach a file.");
        }
    });
}
