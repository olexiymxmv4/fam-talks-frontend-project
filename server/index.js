import fs from "node:fs";
import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import { createServer as createViteServer } from "vite";
import { initData, readData, writeData } from "./storage.js";
import { hashPassword, checkPassword, createToken } from "./auth.js";
import {
    addComment,
    commentExists,
    findThread,
    findThreads,
    getCommentsPage,
    normalizeTag,
    removeFiles,
    toMedia,
    toggleReaction,
    uploadMedia,
    uploadsDir
} from "./helpers.js";
import api from "./api.js";

const root = process.cwd();
const port = Number(process.env.PORT) || 3000;
const loginPattern = /^[a-zA-Z0-9][\w.-]{2,49}$/;
const openapi = JSON.parse(fs.readFileSync(path.join(root, "server", "openapi.json"), "utf-8"));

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
app.use(express.json());
app.use("/uploads", express.static(uploadsDir));
app.use(["/data", "/server"], (req, res) => res.status(404).send("Not found"));

app.use((req, res, next) => {
    const sessions = readData("sessions");
    const session = Object.hasOwn(sessions, req.cookies.sid || "") ? sessions[req.cookies.sid] : null;
    req.user = session?.login || null;
    next();
});

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.use("/api", api);

app.get(["/", "/index.html"], async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    const threads = findThreads({ q, user: req.user });

    await renderPage(req, res, "index.html", (render) => ({
        index: render.renderIndex({ threads, q, back: req.originalUrl })
    }));
});

app.get(["/tag", "/tag.html"], async (req, res) => {
    const tag = normalizeTag(req.query.tag || "math");
    const threads = findThreads({ tag, user: req.user });

    await renderPage(req, res, "tag.html", (render) => ({
        title: `FAM-TALKS - #${tag}`,
        tag: render.renderTag({ tag, threads, back: req.originalUrl })
    }));
});

app.get(["/thread", "/thread.html"], async (req, res) => {
    const id = String(req.query.id || "math");
    const thread = findThread(id);
    if (!thread) {
        await renderPage(req, res, "thread.html", (render) => ({
            title: "FAM-TALKS - Not found",
            thread: render.renderNotFound()
        }), 404);
        return;
    }

    const { comments, page, pages, total } = getCommentsPage(id, req.query.page, req.user);

    await renderPage(req, res, "thread.html", (render) => ({
        title: `FAM-TALKS - ${thread.title}`,
        thread: render.renderThread({
            thread,
            comments,
            total,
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
    if (!findThread(id)) {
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

    const { count } = addComment(id, {
        text,
        media: toMedia(req.files),
        author: req.user || "Guest"
    });
    res.redirect(`${back}&page=${Math.ceil(count / 5)}#comments`);
});

function react(group, exists) {
    return (req, res) => {
        const back = safeBack(req.body?.back);
        if (!req.user) {
            res.redirect("/login.html");
            return;
        }
        const type = req.body?.type;
        if ((type === "like" || type === "dislike") && exists(req.params.id)) {
            toggleReaction(group, req.params.id, req.user, type);
        }
        res.redirect(back);
    };
}

app.post("/threads/:id/react", react("threads", (id) => Boolean(findThread(id))));
app.post("/comments/:id/react", react("comments", commentExists));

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

app.get(["/livedata", "/livedata.html"], (req, res) => {
    res.redirect("/app/live");
});

app.get(["/app", "/app/*splat"], async (req, res) => {
    await renderPage(req, res, "app.html");
});

app.use(vite.middlewares);

app.use((req, res) => {
    res.status(404).send("Not found");
});

app.listen(port, () => {
    console.log(`FAM-TALKS is running on http://localhost:${port}`);
    console.log(`API docs: http://localhost:${port}/api/docs`);
});
