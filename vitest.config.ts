import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  // The tests in e2e/ run in a browser, with Playwright.
  test: { include: ["src/**/*.test.ts"] },
  resolve: {
    // Same order and targets as the paths in tsconfig.json.
    alias: [
      { find: /^@\/domain\//, replacement: `${src}/app/domain/` },
      { find: /^@\//, replacement: `${src}/` },
    ],
  },
});
