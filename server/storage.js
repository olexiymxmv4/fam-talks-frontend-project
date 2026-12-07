import fs from "node:fs";
import path from "node:path";
import { hashPassword } from "./auth.js";

const dataDir = path.join(process.cwd(), "data");

function filePath(name) {
    return path.join(dataDir, `${name}.json`);
}

export function readData(name) {
    return JSON.parse(fs.readFileSync(filePath(name), "utf-8"));
}

export function writeData(name, value) {
    fs.writeFileSync(filePath(name), JSON.stringify(value, null, 2));
}

export function initData() {
    fs.mkdirSync(dataDir, { recursive: true });

    const defaults = {
        users: {
            admin: {
                password: hashPassword(process.env.ADMIN_PASSWORD || "12345"),
                role: "admin",
                createdAt: new Date().toISOString()
            }
        },
        sessions: {},
        threads: [
            {
                id: "math",
                title: "Does anyone know how to solve this?",
                text: "Hi guys. I've got that problem that has to be solved by tomorrow but i have no idea how to. Could y'all help me?",
                tags: ["#math"],
                media: [
                    {
                        type: "image/jpeg",
                        name: "Screenshot of the math problem",
                        url: "/assets/img/thread-math-screenshot.jpg"
                    }
                ],
                author: "admin",
                createdAt: "2026-11-20T10:00:00.000Z"
            }
        ],
        comments: {},
        reactions: { threads: {}, comments: {} },
        contacts: []
    };

    Object.entries(defaults).forEach(([name, value]) => {
        if (!fs.existsSync(filePath(name))) {
            writeData(name, value);
        }
    });
}
