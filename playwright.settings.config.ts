import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/settings",
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3014",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "settings-desktop",
      use: { browserName: "chromium", viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "settings-mobile",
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
      command: "npm run start -- --hostname 127.0.0.1 --port 3014",
      url: "http://127.0.0.1:3014/settings/connection",
      reuseExistingServer: false,
      env: {
        OMNIDESK_IGNORE_SAVED_CONNECTION: "0",
        OMNIDESK_CONFIG_FILE:
          "/private/tmp/omnidesk-settings-browser-connection.json",
        OMNIROUTE_API_KEY: "",
        OMNIROUTE_MANAGEMENT_KEY: "",
        OMNIROUTE_BASE_URL: "",
        OMNIDESK_CHAT_MODE: "gateway",
        OMNIDESK_MANAGEMENT_MODE: "gateway",
        OMNIDESK_APP_ORIGIN: "http://127.0.0.1:3014",
      },
    },
  ],
});
