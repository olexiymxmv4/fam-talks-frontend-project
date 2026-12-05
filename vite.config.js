import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const rootDirectory = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        index: resolve(rootDirectory, "index.html"),
        livedata: resolve(rootDirectory, "livedata.html"),
        thread: resolve(rootDirectory, "thread.html"),
        tag: resolve(rootDirectory, "tag.html"),
        contact: resolve(rootDirectory, "contact.html"),
        login: resolve(rootDirectory, "login.html"),
        create: resolve(rootDirectory, "create.html"),
      },
    },
  },
});
