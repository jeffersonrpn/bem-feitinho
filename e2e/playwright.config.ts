import { defineConfig, devices } from "@playwright/test";

import { SITE_URL } from "./local.mjs";

export default defineConfig({
  outputDir: "./test-results",
  // Every test has its own account, so they can run at the same time.
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    ...devices["Pixel 7"],
    baseURL: SITE_URL,
    locale: "pt-BR",
    actionTimeout: 10_000,
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node e2e/stack.mjs",
    cwd: "..",
    url: SITE_URL,
    timeout: 180_000,
    // The tests need this exact database and build, never a server already open.
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
