import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";
import { readData, writeData } from "./storage.js";

export const uploadsDir = path.join(process.cwd(), "uploads");
export const commentsPerPage = 5;

const mediaExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".mp4", ".webm", ".mp3", ".wav", ".ogg"];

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

export function uploadMedia(req, res, next) {
    upload.array("media", 5)(req, res, (error) => {
        req.uploadError = Boolean(error);
        next();
    });
}

export function toMedia(files = []) {
    return files.map((file) => ({
        type: file.mimetype,
        name: file.originalname,
        url: `/uploads/${file.filename}`
    }));
}

export function removeFiles(files = []) {
    files.forEach((file) => fs.rmSync(file.path, { force: true }));
}

export function normalizeTag(tag) {
    return String(tag).replace(/^#/, "").trim().toLowerCase();
}

export function withReactions(item, votesById, user) {
    const votes = Object.hasOwn(votesById, item.id) ? votesById[item.id] : {};
    const values = Object.values(votes);
    return {
        ...item,
        likes: values.filter((value) => value === "like").length,
        dislikes: values.filter((value) => value === "dislike").length,
        reaction: user ? votes[user] || null : null
    };
}

export function byPopularity(first, second) {
    return second.likes - first.likes || first.dislikes - second.dislikes;
}

export function findThread(id) {
    return readData("threads").find((thread) => thread.id === id) || null;
}

export function commentExists(id) {
    return Object.values(readData("comments")).flat().some((comment) => comment.id === id);
}

export function findThreads({ q = "", tag = "", user = null } = {}) {
    const search = String(q).trim().toLowerCase();
    const selectedTag = tag ? normalizeTag(tag) : "";
    const reactions = readData("reactions");
    return readData("threads")
        .filter((thread) => thread.title.toLowerCase().includes(search))
        .filter((thread) => !selectedTag || thread.tags.some((threadTag) => normalizeTag(threadTag) === selectedTag))
        .map((thread) => withReactions(thread, reactions.threads, user))
        .sort(byPopularity);
}

export function getCommentsPage(threadId, page, user, limit = commentsPerPage) {
    const comments = readData("comments");
    const reactions = readData("reactions");
    const all = (Object.hasOwn(comments, threadId) ? comments[threadId] : [])
        .map((comment) => withReactions(comment, reactions.comments, user))
        .sort(byPopularity);
    const pages = Math.max(1, Math.ceil(all.length / limit));
    const current = Math.min(Math.max(Number.parseInt(page, 10) || 1, 1), pages);
    return {
        comments: all.slice((current - 1) * limit, current * limit),
        page: current,
        pages,
        total: all.length
    };
}

export function addComment(threadId, { text, media, author }) {
    const comments = readData("comments");
    comments[threadId] = Object.hasOwn(comments, threadId) ? comments[threadId] : [];
    const comment = {
        id: `comment-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
        author,
        text,
        media,
        createdAt: new Date().toISOString()
    };
    comments[threadId].push(comment);
    writeData("comments", comments);
    return { comment, count: comments[threadId].length };
}

export function toggleReaction(group, id, user, type) {
    const reactions = readData("reactions");
    const votes = Object.hasOwn(reactions[group], id) ? reactions[group][id] : {};
    if (votes[user] === type) {
        delete votes[user];
    } else {
        votes[user] = type;
    }
    reactions[group][id] = votes;
    writeData("reactions", reactions);
    return withReactions({ id }, reactions[group], user);
}
