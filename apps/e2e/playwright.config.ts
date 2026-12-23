import { defineConfig } from "@playwright/test";

/**
 * Drives a real browser against the already-running local Docker dev stack
 * (docker-compose.dev.yml: web on :3000, admin on :3001, api on :4000) — this
 * config never starts or builds anything itself, it only points at ports
 * that must already be up. See docs/local-dev-seed.md for the seed data
 * these tests depend on.
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
  ],
});
