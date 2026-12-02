import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes("@tiptap") ||
            /node_modules\/[\w-]*prosemirror/.test(id)
          ) {
            return "editor";
          }
          return undefined;
        },
      },
    },
  },
  test: { environment: "jsdom" },
});
