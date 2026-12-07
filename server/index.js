import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import express from "express";
import cookieParser from "cookie-parser";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { initData, readData, writeData } from "./storage.js";
import { hashPassword, checkPassword, createToken } from "./auth.js";

const root = process.cwd();
const port = Number(process.env.PORT) || 3000;
const uploadsDir = path.join(root, "uploads");
const commentsPerPage = 5;
const mediaExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".mp4", ".webm", ".mp3", ".wav", ".ogg"];
const loginPattern = /^[a-zA-Z0-9][\w.-]{2,49}$/;

const messages = {
    bad_login: "Login must contain 3-50 letters, digits, dots, dashes or underscores.",
    bad_password: "Password must contain 6-128 characters.",
    exists: "This login is already registered.",
    wrong: "Wrong login or password.",
    empty_thread: "Title and text are required.",
    long_text: "Text must not exceed 2500 characters.",
    empty_comment: "Write something or attach a file.",
    bad_file: "Files must be images, video or audio up to 5 MB each.",
    empty_contact: "Please write a message.",
    sent: "Thank you! Your message has been sent."
};

initData();
fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
    storage: multer.diskStorage({
        destination: uploadsDir,
        filename: (req, file, done) => {
            const extension = path.extname(file.originalname).toLowerCase();
            done(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${extension}`);
        }
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: 5 },
    fileFilter: (req, file, done) => {
        const extension = path.extname(file.originalname).toLowerCase();
        const allowed = /^(image|video|audio)\//.test(file.mimetype) && mediaExtensions.includes(extension);
        done(allowed ? null : new Error("bad_file"), allowed);
    }
});

function uploadMedia(req, res, next) {
    upload.array("media", 5)(req, res, (error) => {
        req.uploadError = Boolean(error);
        next();
    });
}

function toMedia(files = []) {
    return files.map((file) => ({
        type: file.mimetype,
        name: file.originalname,
        url: `/uploads/${file.filename}`
    }));
}

function removeFiles(files = []) {
    files.forEach((file) => fs.rmSync(file.path, { force: true }));
}

function getTheme(req) {
    if (req.cookies.theme === "dark" || req.cookies.theme === "light") {
        return req.cookies.theme;
    }
    const hour = new Date().getHours();
    return hour >= 21 || hour < 7 ? "dark" : "light";
}

function safeBack(value, fallback = "/") {
    return typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : fallback;
}

function withReactions(item, votesById, user) {
    const votes = votesById[item.id] || {};
    const values = Object.values(votes);
    return {
        ...item,
        likes: values.filter((value) => value === "like").length,
        dislikes: values.filter((value) => value === "dislike").length,
        reaction: user ? votes[user] || null : null
    };
}

function byPopularity(first, second) {
    return second.likes - first.likes || first.dislikes - second.dislikes;
}

function normalizeTag(tag) {
    return String(tag).replace(/^#/, "").trim().toLowerCase();
}

function startSession(res, login) {
    const sessions = readData("sessions");
    const token = createToken();
    sessions[token] = { login, createdAt: new Date().toISOString() };
    writeData("sessions", sessions);
    res.cookie("sid", token, { httpOnly: true, sameSite: "lax", maxAge: 7 * 24 * 60 * 60 * 1000 });
}

const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "custom"
});

async function renderPage(req, res, file, getSlots = () => ({}), status = 200) {
    const render = await vite.ssrLoadModule("/src/ssr/render.jsx");
    const slots = getSlots(render);
    let html = fs.readFileSync(path.join(root, file), "utf-8");
    html = await vite.transformIndexHtml(req.originalUrl, html);

    if (getTheme(req) === "dark") {
        html = html.replace("<body>", '<body class="dark">');
    }
    if (slots.title) {
        html = html.replace(/<title>.*<\/title>/, () => `<title>${render.escapeText(slots.title)}</title>`);
    }
    html = html.replace("<!--ssr-auth-->", () => render.renderAuth(req.user));
    Object.entries(slots).forEach(([name, value]) => {
        html = html.replace(`<!--ssr-${name}-->`, () => value);
    });

    res.status(status).type("html").send(html);
}

const app = express();

app.use(cookieParser());
app.use(express.urlencoded({ extended: false }));
app.use("/uploads", express.static(uploadsDir));
app.use(["/data", "/server"], (req, res) => res.status(404).send("Not found"));

app.use((req, res, next) => {
    const sessions = readData("sessions");
    const session = Object.hasOwn(sessions, req.cookies.sid || "") ? sessions[req.cookies.sid] : null;
    req.user = session?.login || null;
    next();
});

app.get(["/", "/index.html"], async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    const reactions = readData("reactions");
    const threads = readData("threads")
        .filter((thread) => thread.title.toLowerCase().includes(q.toLowerCase()))
        .map((thread) => withReactions(thread, reactions.threads, req.user))
        .sort(byPopularity);

    await renderPage(req, res, "index.html", (render) => ({
        index: render.renderIndex({ threads, q, back: req.originalUrl })
    }));
});

app.get(["/tag", "/tag.html"], async (req, res) => {
    const tag = normalizeTag(req.query.tag || "math");
    const reactions = readData("reactions");
    const threads = readData("threads")
        .filter((thread) => thread.tags.some((threadTag) => normalizeTag(threadTag) === tag))
        .map((thread) => withReactions(thread, reactions.threads, req.user))
        .sort(byPopularity);

    await renderPage(req, res, "tag.html", (render) => ({
        title: `FAM-TALKS - #${tag}`,
        tag: render.renderTag({ tag, threads, back: req.originalUrl })
    }));
});

app.get(["/thread", "/thread.html"], async (req, res) => {
    const id = String(req.query.id || "math");
    const thread = readData("threads").find((item) => item.id === id);
    if (!thread) {
        await renderPage(req, res, "thread.html", (render) => ({
            title: "FAM-TALKS - Not found",
            thread: render.renderNotFound()
        }), 404);
        return;
    }

    const reactions = readData("reactions");
    const comments = readData("comments");
    const allComments = (Object.hasOwn(comments, id) ? comments[id] : [])
        .map((comment) => withReactions(comment, reactions.comments, req.user))
        .sort(byPopularity);
    const pages = Math.max(1, Math.ceil(allComments.length / commentsPerPage));
    const page = Math.min(Math.max(Number.parseInt(req.query.page, 10) || 1, 1), pages);

    await renderPage(req, res, "thread.html", (render) => ({
        title: `FAM-TALKS - ${thread.title}`,
        thread: render.renderThread({
            thread,
            comments: allComments.slice((page - 1) * commentsPerPage, page * commentsPerPage),
            total: allComments.length,
            page,
            pages,
            user: req.user,
            back: req.originalUrl,
            error: messages[req.query.error] || ""
        })
    }));
});

app.post("/threads/:id/comments", uploadMedia, (req, res) => {
    const id = req.params.id;
    const back = `/thread.html?id=${encodeURIComponent(id)}`;
    if (!readData("threads").some((thread) => thread.id === id)) {
        removeFiles(req.files);
        res.status(404).send("Thread not found");
        return;
    }
    if (req.uploadError) {
        res.redirect(`${back}&error=bad_file#comments`);
        return;
    }

    const text = String(req.body?.comment || "").trim();
    if ((!text && !req.files?.length) || text.length > 2500) {
        removeFiles(req.files);
        res.redirect(`${back}&error=${text.length > 2500 ? "long_text" : "empty_comment"}#comments`);
        return;
    }

    const comments = readData("comments");
    comments[id] = comments[id] || [];
    comments[id].push({
        id: `comment-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
        author: req.user || "Guest",
        text,
        media: toMedia(req.files),
        createdAt: new Date().toISOString()
    });
    writeData("comments", comments);

    const pages = Math.ceil(comments[id].length / commentsPerPage);
    res.redirect(`${back}&page=${pages}#comments`);
});

function react(group, exists) {
    return (req, res) => {
        const back = safeBack(req.body?.back);
        if (!req.user) {
            res.redirect("/login.html");
            return;
        }
        const type = req.body?.type;
        const id = req.params.id;
        if ((type !== "like" && type !== "dislike") || !exists(id)) {
            res.redirect(back);
            return;
        }

        const reactions = readData("reactions");
        const votes = Object.hasOwn(reactions[group], id) ? reactions[group][id] : {};
        if (votes[req.user] === type) {
            delete votes[req.user];
        } else {
            votes[req.user] = type;
        }
        reactions[group][id] = votes;
        writeData("reactions", reactions);
        res.redirect(back);
    };
}

app.post("/threads/:id/react", react("threads", (id) =>
    readData("threads").some((thread) => thread.id === id)
));

app.post("/comments/:id/react", react("comments", (id) =>
    Object.values(readData("comments")).flat().some((comment) => comment.id === id)
));

app.get(["/create", "/create.html"], async (req, res) => {
    if (!req.user) {
        res.redirect("/login.html");
        return;
    }
    await renderPage(req, res, "create.html", (render) => ({
        message: render.renderMessage({ id: "thread-message", text: messages[req.query.error] || "" })
    }));
});

app.post("/threads", uploadMedia, (req, res) => {
    if (!req.user) {
        removeFiles(req.files);
        res.redirect("/login.html");
        return;
    }
    if (req.uploadError) {
        res.redirect("/create.html?error=bad_file");
        return;
    }

    const title = String(req.body?.title || "").trim().slice(0, 200);
    const text = String(req.body?.text || "").trim();
    const tags = String(req.body?.tags || "")
        .split(/[\s,]+/)
        .map((tag) => `#${normalizeTag(tag)}`)
        .filter((tag, index, list) => tag !== "#" && list.indexOf(tag) === index)
        .slice(0, 10);

    if (!title || !text || text.length > 2500) {
        removeFiles(req.files);
        res.redirect(`/create.html?error=${text.length > 2500 ? "long_text" : "empty_thread"}`);
        return;
    }

    const threads = readData("threads");
    const thread = {
        id: `thread-${Date.now()}`,
        title,
        text,
        tags,
        media: toMedia(req.files),
        author: req.user,
        createdAt: new Date().toISOString()
    };
    threads.unshift(thread);
    writeData("threads", threads);
    res.redirect(`/thread.html?id=${encodeURIComponent(thread.id)}`);
});

app.get(["/login", "/login.html"], async (req, res) => {
    await renderPage(req, res, "login.html", (render) => ({
        message: render.renderMessage({ id: "login-message", text: messages[req.query.error] || "" })
    }));
});

app.post("/register", (req, res) => {
    const login = String(req.body?.login || "").trim();
    const password = String(req.body?.password || "");
    const fail = (error) => res.redirect(`/login.html?mode=register&error=${error}`);

    if (!loginPattern.test(login)) return fail("bad_login");
    if (password.length < 6 || password.length > 128) return fail("bad_password");

    const users = readData("users");
    if (Object.hasOwn(users, login)) return fail("exists");

    users[login] = {
        password: hashPassword(password),
        role: "user",
        createdAt: new Date().toISOString()
    };
    writeData("users", users);
    startSession(res, login);
    res.redirect("/");
});

app.post("/login", (req, res) => {
    const login = String(req.body?.login || "").trim();
    const password = String(req.body?.password || "");
    const users = readData("users");

    if (!Object.hasOwn(users, login) || !checkPassword(password, users[login].password)) {
        res.redirect("/login.html?error=wrong");
        return;
    }
    startSession(res, login);
    res.redirect("/");
});

app.post("/logout", (req, res) => {
    const sessions = readData("sessions");
    if (Object.hasOwn(sessions, req.cookies.sid || "")) {
        delete sessions[req.cookies.sid];
        writeData("sessions", sessions);
    }
    res.clearCookie("sid");
    res.redirect("/");
});

app.get(["/contact", "/contact.html"], async (req, res) => {
    const code = req.query.sent ? "sent" : req.query.error;
    await renderPage(req, res, "contact.html", (render) => ({
        message: render.renderMessage({ id: "contact-message", text: messages[code] || "", success: code === "sent" })
    }));
});

app.post("/submit-contact", (req, res) => {
    const message = String(req.body?.message || "").trim().slice(0, 2500);
    if (!message) {
        res.redirect("/contact.html?error=empty_contact");
        return;
    }
    const contacts = readData("contacts");
    contacts.push({
        topic: String(req.body?.topic || "other"),
        message,
        author: req.user || "Guest",
        createdAt: new Date().toISOString()
    });
    writeData("contacts", contacts);
    res.redirect("/contact.html?sent=1");
});

app.get(["/livedata", "/livedata.html"], async (req, res) => {
    await renderPage(req, res, "livedata.html");
});

app.use(vite.middlewares);

app.use((req, res) => {
    res.status(404).send("Not found");
});

app.listen(port, () => {
    console.log(`FAM-TALKS is running on http://localhost:${port}`);
});
