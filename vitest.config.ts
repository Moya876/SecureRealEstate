import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({ resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)), "server-only": fileURLToPath(new URL("./tests/server-only.ts", import.meta.url)) } }, test: { environment: "node", fileParallelism: false, testTimeout: 20000, hookTimeout: 30000, env: { BETTER_AUTH_URL: "http://localhost:3000", BETTER_AUTH_SECRET: "test-only-random-secret-at-least-32-characters-long" } } });
