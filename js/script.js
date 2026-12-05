const STORAGE = {
    users: "famTalksUsers",
    session: "famTalksSession",
    threads: "famTalksThreads",
    reactions: "famTalksReactions",
    comments: "famTalksComments",
    commentReactions: "famTalksCommentReactions",
    theme: "famTalksTheme"
};

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : fallback;
    } catch {
        return fallback;
    }
}

function writeStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function readFilesAsDataUrls(files) {
    return Promise.all(Array.from(files).map((file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result !== "string") {
                reject(new Error(`Could not read ${file.name}.`));
                return;
            }
            resolve({
                type: file.type,
                name: file.name,
                dataUrl: reader.result
            });
        };
        reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
        reader.readAsDataURL(file);
    })));
}

function getSession() {
    return readStorage(STORAGE.session, null);
}

function setSession(login) {
    writeStorage(STORAGE.session, login ? { login } : null);
}

function escapeDisplay(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function setMessage(element, text, success = false) {
    if (!element) return;
    element.textContent = text;
    element.className = success ? "success-msg" : "error-msg";
}

const themeBtn = document.getElementById("theme-btn");

function setDark() {
    document.body.classList.add("dark");
    writeStorage(STORAGE.theme, "dark");
    themeBtn.textContent = "☀️";
    themeBtn.removeEventListener("click", setDark);
    themeBtn.addEventListener("click", setLight);
}

function setLight() {
    document.body.classList.remove("dark");
    writeStorage(STORAGE.theme, "light");
    themeBtn.textContent = "🌙";
    themeBtn.removeEventListener("click", setLight);
    themeBtn.addEventListener("click", setDark);
}

if (themeBtn) {
    if (readStorage(STORAGE.theme, "light") === "dark") {
        setDark();
    } else {
        themeBtn.addEventListener("click", setDark);
    }
}

const authLink = document.getElementById("auth-link");
const session = getSession();
if (authLink) {
    if (session) {
        authLink.textContent = session.login;
        authLink.href = "#";
        authLink.addEventListener("click", (event) => {
            event.preventDefault();
            if (window.confirm("Log out?")) {
                setSession(null);
                window.location.reload();
            }
        });
    } else {
        authLink.textContent = "Login";
        authLink.href = "login.html";
    }
}

const searchInput = document.getElementById("search-input");
if (searchInput) {
    searchInput.addEventListener("input", () => {
        const text = searchInput.value.trim().toLowerCase();
        document.querySelectorAll(".thread-card").forEach((card) => {
            const title = card.querySelector("h2")?.textContent.toLowerCase() ?? "";
            card.style.display = title.includes(text) ? "flex" : "none";
        });
    });

    document.querySelector(".search-form")?.addEventListener("submit", (event) => {
        event.preventDefault();
    });
}

function getThreadId(card) {
    return card.dataset.threadId || card.querySelector("h2")?.textContent.trim() || "";
}

function getReaction(threadId) {
    const reactions = readStorage(STORAGE.reactions, {});
    return reactions[`${getSession()?.login || "guest"}:${threadId}`] || null;
}

function getThreadReactionCounts(threadId) {
    const threadReactions = readStorage(STORAGE.reactions, {});
    let likes = 0;
    let dislikes = 0;
    Object.entries(threadReactions).forEach(([key, value]) => {
        if (key.endsWith(`:${threadId}`)) {
            if (value === "like") likes++;
            if (value === "dislike") dislikes++;
        }
    });
    return { likes, dislikes };
}

function sortThreadCards(container) {
    if (!container) return;
    const cards = [...container.querySelectorAll(":scope > .thread-card")];
    cards.sort((first, second) => {
        const firstThreadId = getThreadId(first);
        const secondThreadId = getThreadId(second);
        const firstCounts = getThreadReactionCounts(firstThreadId);
        const secondCounts = getThreadReactionCounts(secondThreadId);
        if (secondCounts.likes !== firstCounts.likes) {
            return secondCounts.likes - firstCounts.likes;
        }
        return firstCounts.dislikes - secondCounts.dislikes;
    });
    cards.forEach((card) => container.appendChild(card));
}

function setReaction(threadId, type) {
    const sessionUser = getSession();
    if (!sessionUser) {
        window.location.href = "login.html";
        return;
    }

    const reactions = readStorage(STORAGE.reactions, {});
    const key = `${sessionUser.login}:${threadId}`;
    const current = reactions[key];
    if (current === type) {
        delete reactions[key];
    } else {
        reactions[key] = type;
    }
    writeStorage(STORAGE.reactions, reactions);
    updateReactionCard(threadId);
}

function updateReactionCard(threadId) {
    const card = document.querySelector(`[data-thread-id="${CSS.escape(threadId)}"]`);
    if (!card) return;

    const reaction = getReaction(threadId);
    card.querySelector(".like-btn")?.classList.toggle("active", reaction === "like");
    card.querySelector(".dislike-btn")?.classList.toggle("active", reaction === "dislike");

    const { likes, dislikes } = getThreadReactionCounts(threadId);
    const likeCount = card.querySelector(".like-count");
    const dislikeCount = card.querySelector(".dislike-count");
    if (likeCount) likeCount.textContent = String(likes);
    if (dislikeCount) dislikeCount.textContent = String(dislikes);
    sortThreadCards(card.closest("section"));
}

document.querySelectorAll(".thread-card").forEach((card) => {
    const threadId = getThreadId(card);
    card.dataset.threadId = threadId;
    card.querySelector(".like-btn")?.addEventListener("click", () => setReaction(threadId, "like"));
    card.querySelector(".dislike-btn")?.addEventListener("click", () => setReaction(threadId, "dislike"));
    updateReactionCard(threadId);
});

const loginForm = document.getElementById("login-form");
if (loginForm) {
    const loginInput = document.getElementById("login");
    const passwordInput = document.getElementById("password");
    const message = document.getElementById("login-message");
    const authTitle = document.getElementById("auth-title");
    const toggleAuthMode = document.getElementById("toggle-auth-mode");
    const submitButton = loginForm.querySelector("button[type='submit']");
    let registerMode = false;

    toggleAuthMode.addEventListener("click", () => {
        registerMode = !registerMode;
        authTitle.textContent = registerMode ? "Register" : "Login";
        submitButton.textContent = registerMode ? "Register" : "Login";
        passwordInput.autocomplete = registerMode ? "new-password" : "current-password";
        passwordInput.minLength = registerMode ? 6 : 5;
        toggleAuthMode.textContent = registerMode ? "Login instead" : "Register instead";
        toggleAuthMode.setAttribute("aria-pressed", String(registerMode));
        setMessage(message, "");
        passwordInput.value = "";
    });

    loginForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const login = loginInput.value.trim();
        const password = passwordInput.value;
        if (login.length < 3 || login.length > 50 || /\s/.test(login)) {
            setMessage(message, "Login must contain 3-50 characters and no spaces.");
            return;
        }
        if (!(login === "admin" && password === "12345") && (password.length < 6 || password.length > 128)) {
            setMessage(message, "Password must contain 6-128 characters.");
            return;
        }

        const users = readStorage(STORAGE.users, {});
        if (registerMode) {
            if (users[login]) {
                setMessage(message, "This login is already registered.");
                return;
            }
            users[login] = { password };
            writeStorage(STORAGE.users, users);
            setSession(login);
            setMessage(message, "Registration successful.", true);
            window.setTimeout(() => { window.location.href = "index.html"; }, 400);
            return;
        }

        if (users[login]?.password === password) {
            setSession(login);
            setMessage(message, "Welcome!", true);
            window.setTimeout(() => { window.location.href = "index.html"; }, 400);
        } else if (login === "admin" && password === "12345") {
            setSession(login);
            setMessage(message, "Welcome, admin!", true);
            window.setTimeout(() => { window.location.href = "index.html"; }, 400);
        } else {
            setMessage(message, "Wrong login or password.");
        }
    });
}

const threadForm = document.getElementById("thread-form");
if (threadForm) {
    if (!getSession()) {
        window.location.href = "login.html";
    } else {
        const textInput = document.getElementById("thread-text");
        const textCount = document.getElementById("thread-text-count");
        textInput.addEventListener("input", () => {
            textCount.textContent = String(textInput.value.length);
        });

        threadForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const title = document.getElementById("thread-title").value.trim();
            const text = textInput.value.trim();
            const tags = document.getElementById("thread-tags").value
                .split(/[\s,]+/)
                .map((tag) => tag.startsWith("#") ? tag : `#${tag}`)
                .filter((tag, index, list) => tag !== "#" && list.indexOf(tag) === index)
                .slice(0, 10);
            const mediaInput = document.getElementById("thread-media");
            const message = document.getElementById("thread-message");

            if (!title || !text) {
                setMessage(message, "Title and text are required.");
                return;
            }
            if (text.length > 2500) {
                setMessage(message, "Thread text must not exceed 2500 characters.");
                return;
            }

            const saveThread = (media = []) => {
                const threads = readStorage(STORAGE.threads, []);
                const thread = {
                    id: `thread-${Date.now()}`,
                    title,
                    text,
                    tags,
                    media,
                    author: getSession().login,
                    createdAt: new Date().toISOString()
                };
                threads.unshift(thread);
                try {
                    writeStorage(STORAGE.threads, threads);
                } catch {
                    setMessage(message, "Could not save the thread. Browser storage may be full.");
                    return;
                }
                setMessage(message, "Thread published.", true);
                window.setTimeout(() => { window.location.href = "index.html"; }, 400);
            };

            const files = Array.from(mediaInput.files);
            if (files.some((file) => file.size > 5 * 1024 * 1024)) {
                setMessage(message, "Multimedia file must not exceed 5 MB.");
            } else {
                readFilesAsDataUrls(files)
                    .then(saveThread)
                    .catch((error) => setMessage(message, error.message));
            }
        });
    }
}

const customThreads = readStorage(STORAGE.threads, []);
const indexSection = document.getElementById("search-input")?.closest("section");
if (indexSection && customThreads.length) {
    customThreads.forEach((thread) => {
        const article = document.createElement("article");
        article.className = "thread-card";
        article.dataset.threadId = thread.id;
        const tagLinks = thread.tags.map((tag) => {
            const tagName = tag.replace(/^#/, "").toLowerCase();
            return `<a href="tag.html?tag=${encodeURIComponent(tagName)}">${escapeDisplay(tag)}</a>`;
        }).join(" ");
        article.innerHTML = `
            <h2><a href="thread.html?id=${encodeURIComponent(thread.id)}">${escapeDisplay(thread.title)}</a> ${tagLinks}</h2>
            <div class="thread-actions">
                <button class="like-btn" aria-label="Like"></button>
                <span class="like-count">0</span>
                <button class="dislike-btn" aria-label="Dislike"></button>
                <span class="dislike-count">0</span>
            </div>`;
        indexSection.appendChild(article);
        article.querySelector(".like-btn").addEventListener("click", () => setReaction(thread.id, "like"));
        article.querySelector(".dislike-btn").addEventListener("click", () => setReaction(thread.id, "dislike"));
        updateReactionCard(thread.id);
    });
    sortThreadCards(indexSection);
}

document.querySelectorAll("a").forEach((link) => {
    const label = link.textContent.trim();
    if (label.startsWith("#")) {
        const tagName = label.slice(1).trim().toLowerCase();
        if (tagName) {
            link.href = `tag.html?tag=${encodeURIComponent(tagName)}`;
        }
    }
});

const taggedThreadsSection = document.getElementById("tagged-threads");
if (taggedThreadsSection) {
    const params = new URLSearchParams(window.location.search);
    const selectedTag = (params.get("tag") || "math").replace(/^#/, "").trim().toLowerCase();
    const heading = document.getElementById("tag-heading");
    if (heading) {
        heading.textContent = `#${selectedTag}`;
        document.title = `FAM-TALKS - #${selectedTag}`;
    }

    if (selectedTag === "math") {
        const mathArticle = document.createElement("article");
        mathArticle.className = "thread-card";
        mathArticle.dataset.threadId = "math";
        mathArticle.innerHTML = `
            <h2><a href="thread.html?id=math">Does anyone know how to solve this?</a> <a href="tag.html?tag=math">#math</a></h2>
            <div class="thread-actions">
                <button class="like-btn" aria-label="Like"></button>
                <span class="like-count">0</span>
                <button class="dislike-btn" aria-label="Dislike"></button>
                <span class="dislike-count">0</span>
            </div>`;
        taggedThreadsSection.appendChild(mathArticle);
        mathArticle.querySelector(".like-btn").addEventListener("click", () => setReaction("math", "like"));
        mathArticle.querySelector(".dislike-btn").addEventListener("click", () => setReaction("math", "dislike"));
        updateReactionCard("math");
    }

    const matchingThreads = customThreads.filter((thread) =>
        thread.tags.some((tag) => tag.replace(/^#/, "").toLowerCase() === selectedTag)
    );

    if (!matchingThreads.length && selectedTag !== "math") {
        const empty = document.createElement("p");
        empty.className = "no-tagged-threads";
        empty.textContent = "No threads with this hashtag yet.";
        taggedThreadsSection.appendChild(empty);
    }

    matchingThreads.forEach((thread) => {
        const article = document.createElement("article");
        article.className = "thread-card";
        article.dataset.threadId = thread.id;
        const tagLinks = thread.tags.map((tag) => {
            const tagName = tag.replace(/^#/, "").toLowerCase();
            return `<a href="tag.html?tag=${encodeURIComponent(tagName)}">${escapeDisplay(tag)}</a>`;
        }).join(" ");
        article.innerHTML = `
            <h2><a href="thread.html?id=${encodeURIComponent(thread.id)}">${escapeDisplay(thread.title)}</a> ${tagLinks}</h2>
            <div class="thread-actions">
                <button class="like-btn" aria-label="Like"></button>
                <span class="like-count">0</span>
                <button class="dislike-btn" aria-label="Dislike"></button>
                <span class="dislike-count">0</span>
            </div>`;
        taggedThreadsSection.appendChild(article);
        article.querySelector(".like-btn").addEventListener("click", () => setReaction(thread.id, "like"));
        article.querySelector(".dislike-btn").addEventListener("click", () => setReaction(thread.id, "dislike"));
        updateReactionCard(thread.id);
    });
    sortThreadCards(taggedThreadsSection);
}

const commentForm = document.getElementById("comment-form");
if (commentForm) {
    const params = new URLSearchParams(window.location.search);
    const threadId = params.get("id") || "math";
    const commentText = document.getElementById("comment-text");
    const authorInput = document.getElementById("comment-author");
    const commentsList = document.getElementById("comments-list");
    const commentMedia = document.getElementById("comment-media");
    const commentAttachment = document.getElementById("comment-attachment");
    const commentAttachmentName = document.getElementById("comment-attachment-name");
    const commentRemoveMedia = document.getElementById("comment-remove-media");
    const commentCancel = document.getElementById("comment-cancel");

    if (authorInput) authorInput.textContent = getSession()?.login || "Guest";

    commentMedia?.addEventListener("change", () => {
        const files = Array.from(commentMedia.files);
        if (files.some((file) => file.size > 5 * 1024 * 1024)) {
            commentMedia.value = "";
            commentAttachment.hidden = true;
            commentAttachmentName.textContent = "";
            window.alert("The multimedia file must not exceed 5 MB.");
            return;
        }
        commentAttachmentName.textContent = files.map((file) => file.name).join(", ");
        commentAttachment.hidden = files.length === 0;
    });

    function clearCommentComposer() {
        commentText.value = "";
        if (commentMedia) commentMedia.value = "";
        if (commentAttachment) commentAttachment.hidden = true;
        if (commentAttachmentName) commentAttachmentName.textContent = "";
    }

    commentRemoveMedia?.addEventListener("click", () => {
        commentMedia.value = "";
        commentAttachment.hidden = true;
        commentAttachmentName.textContent = "";
    });
    commentCancel?.addEventListener("click", clearCommentComposer);

    function getCommentReaction(commentId) {
        const reactions = readStorage(STORAGE.commentReactions, {});
        const login = getSession()?.login;
        return login ? reactions[`${login}:${threadId}:${commentId}`] || null : null;
    }

    function getCommentReactionCounts(commentId) {
        const reactions = readStorage(STORAGE.commentReactions, {});
        let likes = 0;
        let dislikes = 0;
        Object.entries(reactions).forEach(([key, value]) => {
            if (key.endsWith(`:${threadId}:${commentId}`)) {
                if (value === "like") likes++;
                if (value === "dislike") dislikes++;
            }
        });
        return { likes, dislikes };
    }

    function setCommentReaction(commentId, type) {
        if (!getSession()) {
            window.location.href = "login.html";
            return;
        }

        const reactions = readStorage(STORAGE.commentReactions, {});
        const key = `${getSession().login}:${threadId}:${commentId}`;
        reactions[key] = reactions[key] === type ? null : type;
        writeStorage(STORAGE.commentReactions, reactions);
        renderComments();
    }

    function renderComments() {
        const comments = readStorage(STORAGE.comments, {})[threadId] || [];
        let changed = false;
        comments.forEach((comment) => {
            if (!comment.id) {
                comment.id = `comment-${Date.now()}-${Math.random().toString(36).slice(2)}`;
                changed = true;
            }
        });
        if (changed) {
            const allComments = readStorage(STORAGE.comments, {});
            allComments[threadId] = comments;
            writeStorage(STORAGE.comments, allComments);
        }

        const orderedComments = [...comments].sort((first, second) => {
            const firstCounts = getCommentReactionCounts(first.id);
            const secondCounts = getCommentReactionCounts(second.id);
            if (secondCounts.likes !== firstCounts.likes) {
                return secondCounts.likes - firstCounts.likes;
            }
            return firstCounts.dislikes - secondCounts.dislikes;
        });

        commentsList.replaceChildren();
        orderedComments.forEach((comment) => {
            const counts = getCommentReactionCounts(comment.id);
            const reaction = getCommentReaction(comment.id);
            const block = document.createElement("article");
            block.className = "comment-block";
            block.dataset.commentId = comment.id;
            block.innerHTML = `
                <strong class="comment-author">${escapeDisplay(comment.author || "Guest")}</strong>
                <p>${escapeDisplay(comment.text)}</p>
                <div class="comment-actions">
                    <button type="button" class="comment-reaction-btn like ${reaction === "like" ? "active" : ""}" aria-label="Like comment">
                        &#128077; <span>${counts.likes}</span>
                    </button>
                    <button type="button" class="comment-reaction-btn dislike ${reaction === "dislike" ? "active" : ""}" aria-label="Dislike comment">
                        &#128078; <span>${counts.dislikes}</span>
                    </button>
                </div>`;
            const mediaItems = Array.isArray(comment.media)
                ? comment.media
                : comment.media ? [comment.media] : [];
            mediaItems.forEach((media) => {
                if (!media?.dataUrl) return;
                let mediaElement;
                if (media.type?.startsWith("image/")) {
                    mediaElement = document.createElement("img");
                    mediaElement.className = "comment-media";
                    mediaElement.alt = media.name || "Attached image";
                } else if (media.type?.startsWith("video/")) {
                    mediaElement = document.createElement("video");
                    mediaElement.className = "comment-media";
                    mediaElement.controls = true;
                } else if (media.type?.startsWith("audio/")) {
                    mediaElement = document.createElement("audio");
                    mediaElement.className = "comment-media";
                    mediaElement.controls = true;
                }
                if (mediaElement) {
                    mediaElement.src = media.dataUrl;
                    block.insertBefore(mediaElement, block.querySelector(".comment-actions"));
                }
            });
            block.querySelector(".like").addEventListener("click", () => setCommentReaction(comment.id, "like"));
            block.querySelector(".dislike").addEventListener("click", () => setCommentReaction(comment.id, "dislike"));
            commentsList.appendChild(block);
        });
    }

    renderComments();

    commentForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const text = commentText.value.trim();
        const files = Array.from(commentMedia?.files || []);
        if (!text && files.length === 0) return;
        if (text.length > 2500) return;

        const saveComment = (media = []) => {
            const comments = readStorage(STORAGE.comments, {});
            comments[threadId] = comments[threadId] || [];
            comments[threadId].push({
                id: `comment-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                author: getSession()?.login || "Guest",
                text,
                media
            });
            try {
                writeStorage(STORAGE.comments, comments);
            } catch {
                window.alert("Could not save the comment. Browser storage may be full.");
                return;
            }
            clearCommentComposer();
            renderComments();
        };

        if (files.some((file) => file.size > 5 * 1024 * 1024)) {
            window.alert("The multimedia file must not exceed 5 MB.");
            return;
        }
        readFilesAsDataUrls(files).then(saveComment).catch((error) => window.alert(error.message));
    });

    const customThread = customThreads.find((thread) => thread.id === threadId);
    if (customThread) {
        const heading = document.querySelector("article h1");
        if (heading) heading.textContent = customThread.title;
        const tag = document.getElementById("thread-tags");
        if (tag) {
            tag.textContent = "";
            customThread.tags.forEach((threadTag, index) => {
                if (index > 0) tag.append(document.createTextNode(" "));
                const tagLink = document.createElement("a");
                const tagName = threadTag.replace(/^#/, "").toLowerCase();
                tagLink.href = `tag.html?tag=${encodeURIComponent(tagName)}`;
                tagLink.textContent = threadTag;
                tag.append(tagLink);
            });
        }
        const threadContent = document.getElementById("thread-content");
        const textParagraph = threadContent?.querySelector("p");
        if (textParagraph) textParagraph.textContent = customThread.text;
        const author = document.querySelector(".thread-author");
        if (author) author.innerHTML = `Posted by <strong>${escapeDisplay(customThread.author)}</strong>`;
        const image = threadContent?.querySelector("img");
        if (image) image.remove();
        const mediaItems = Array.isArray(customThread.media)
            ? customThread.media
            : customThread.media ? [customThread.media] : [];
        mediaItems.forEach((media) => {
            if (!media?.dataUrl) return;
            let mediaElement;
            if (media.type?.startsWith("image/")) {
                mediaElement = document.createElement("img");
                mediaElement.alt = media.name || "Attached image";
            } else if (media.type?.startsWith("video/")) {
                mediaElement = document.createElement("video");
                mediaElement.controls = true;
            } else if (media.type?.startsWith("audio/")) {
                mediaElement = document.createElement("audio");
                mediaElement.controls = true;
            }
            if (mediaElement) {
                mediaElement.className = "thread-media";
                mediaElement.src = media.dataUrl;
                threadContent?.insertBefore(mediaElement, textParagraph);
            }
        });
    }
}
