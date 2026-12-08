import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: 2,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3010",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium-desktop",
      use: { browserName: "chromium", viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "chromium-mobile",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 900 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    env: {
      OMNIDESK_IGNORE_SAVED_CONNECTION: "1",
      OMNIDESK_APP_ORIGIN: "http://127.0.0.1:3010",
      OMNIDESK_CONFIG_FILE:
        "/private/tmp/omnidesk-playwright-config-ts-connection.json",
      OMNIDESK_CHAT_MODE: "mock",
      OMNIDESK_MANAGEMENT_MODE: "mock",
    },
    command: "npm run start -- --hostname 127.0.0.1 --port 3010",
    url: "http://127.0.0.1:3010/chat",
    timeout: 30_000,
    reuseExistingServer: false,
  },
});
