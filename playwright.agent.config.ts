import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";
const agentHome = path.join(os.tmpdir(), "omnidesk-agent-e2e-" + process.pid);
export default defineConfig({
  testDir: "./tests/agent-ui",
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3015",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "agent-desktop",
      use: { browserName: "chromium", viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "agent-mobile",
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
      command: "node tests/fixtures/agent.mjs",
      url: "http://127.0.0.1:20241/health",
      reuseExistingServer: false,
      env: {
        OMNIDESK_AGENT_HOME: agentHome,
        OMNIDESK_CONFIG_FILE: path.join(agentHome, "web", "connection.json"),
      },
    },
    {
      command: "npm run start -- --hostname 127.0.0.1 --port 3015",
      url: "http://127.0.0.1:3015/projects",
      reuseExistingServer: false,
      env: {
        OMNIDESK_AGENT_HOME: agentHome,
        OMNIDESK_APP_ORIGIN: "http://127.0.0.1:3015",
        OMNIDESK_PROJECTS_HOME: path.join(agentHome, "projects"),
        OMNIDESK_IGNORE_SAVED_CONNECTION: "0",
        OMNIDESK_CONFIG_FILE: path.join(agentHome, "web", "connection.json"),
        OMNIDESK_CHAT_MODE: "mock",
        OMNIDESK_MANAGEMENT_MODE: "mock",
      },
    },
  ],
});
