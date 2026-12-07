import express from "express";
import { readData } from "./storage.js";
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
    withReactions
} from "./helpers.js";

const api = express.Router();

api.get("/me", (req, res) => {
    res.json({ user: req.user });
});

api.get("/tags", (req, res) => {
    const tags = readData("threads").flatMap((thread) => thread.tags.map(normalizeTag));
    res.json([...new Set(tags)].sort());
});

api.get("/threads", (req, res) => {
    res.json(findThreads({
        q: typeof req.query.q === "string" ? req.query.q.slice(0, 100) : "",
        tag: typeof req.query.tag === "string" ? req.query.tag : "",
        user: req.user
    }));
});

api.get("/threads/:id", (req, res) => {
    const thread = findThread(req.params.id);
    if (!thread) {
        res.status(404).json({ error: "Thread not found." });
        return;
    }
    res.json(withReactions(thread, readData("reactions").threads, req.user));
});

api.get("/threads/:id/comments", (req, res) => {
    if (!findThread(req.params.id)) {
        res.status(404).json({ error: "Thread not found." });
        return;
    }
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 5, 1), 20);
    res.json(getCommentsPage(req.params.id, req.query.page, req.user, limit));
});

api.post("/threads/:id/comments", uploadMedia, (req, res) => {
    if (!findThread(req.params.id)) {
        removeFiles(req.files);
        res.status(404).json({ error: "Thread not found." });
        return;
    }
    if (req.uploadError) {
        res.status(400).json({ error: "Files must be images, video or audio up to 5 MB each." });
        return;
    }

    const text = String(req.body?.comment || "").trim();
    if ((!text && !req.files?.length) || text.length > 2500) {
        removeFiles(req.files);
        res.status(400).json({ error: text ? "Comment must not exceed 2500 characters." : "Write something or attach a file." });
        return;
    }

    const { comment } = addComment(req.params.id, {
        text,
        media: toMedia(req.files),
        author: req.user || "Guest"
    });
    res.status(201).json({ ...comment, likes: 0, dislikes: 0, reaction: null });
});

function react(group, exists) {
    return (req, res) => {
        if (!req.user) {
            res.status(401).json({ error: "Log in to react." });
            return;
        }
        const type = req.body?.type;
        if (type !== "like" && type !== "dislike") {
            res.status(400).json({ error: "Type must be like or dislike." });
            return;
        }
        if (!exists(req.params.id)) {
            res.status(404).json({ error: "Not found." });
            return;
        }
        res.json(toggleReaction(group, req.params.id, req.user, type));
    };
}

api.post("/threads/:id/react", react("threads", (id) => Boolean(findThread(id))));
api.post("/comments/:id/react", react("comments", commentExists));

api.use((req, res) => {
    res.status(404).json({ error: "Unknown API endpoint." });
});

export default api;
