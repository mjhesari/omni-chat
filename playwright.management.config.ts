import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/management",
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: [["list"]],
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: "http://127.0.0.1:3013",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "management-desktop",
      use: { browserName: "chromium", viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "management-mobile",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 900 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: [
    {
      command: "node tests/fixtures/management.mjs",
      url: "http://127.0.0.1:20130/health",
      reuseExistingServer: false,
    },
    {
      command: "npm run start -- --hostname 127.0.0.1 --port 3013",
      url: "http://127.0.0.1:3013/chat",
      reuseExistingServer: false,
      env: {
        OMNIDESK_IGNORE_SAVED_CONNECTION: "1",
        OMNIDESK_CONFIG_FILE:
          "/private/tmp/omnidesk-playwright-management-config-ts-connection.json",
        OMNIDESK_CHAT_MODE: "gateway",
        OMNIDESK_MANAGEMENT_MODE: "gateway",
        OMNIROUTE_BASE_URL: "http://127.0.0.1:20130",
        OMNIROUTE_API_KEY: "fixture-inference",
        OMNIROUTE_MANAGEMENT_KEY: "fixture-management",
        OMNIDESK_APP_ORIGIN: "http://127.0.0.1:3013",
      },
    },
  ],
});
