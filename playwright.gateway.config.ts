import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/gateway",
  workers: 1,
  timeout: 30000,
  expect: { timeout: 10000 },
  reporter: [["list"]],
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: "http://127.0.0.1:3012",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "gateway-desktop",
      use: { browserName: "chromium", viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "gateway-mobile",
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
      command: "node tests/fixtures/gateway.mjs",
      url: "http://127.0.0.1:20129/health",
      reuseExistingServer: false,
    },
    {
      command: "npm run start -- --hostname 127.0.0.1 --port 3012",
      url: "http://127.0.0.1:3012/chat",
      reuseExistingServer: false,
      env: {
        OMNIDESK_IGNORE_SAVED_CONNECTION: "1",
        OMNIDESK_CONFIG_FILE:
          "/private/tmp/omnidesk-playwright-gateway-config-ts-connection.json",
        OMNIDESK_CHAT_MODE: "gateway",
        OMNIDESK_MANAGEMENT_MODE: "mock",
        OMNIROUTE_BASE_URL: "http://127.0.0.1:20129",
        OMNIROUTE_API_KEY: "fixture-only",
        OMNIDESK_APP_ORIGIN: "http://127.0.0.1:3012",
      },
    },
  ],
});
