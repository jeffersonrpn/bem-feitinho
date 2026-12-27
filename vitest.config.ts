import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  resolve: {
    // Same order and targets as the paths in tsconfig.json.
    alias: [
      { find: /^@\/domain\//, replacement: `${src}/app/domain/` },
      { find: /^@\//, replacement: `${src}/` },
    ],
  },
});
