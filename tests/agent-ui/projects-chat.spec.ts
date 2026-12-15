import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

test("a folder opens from the UI, chats inline, applies a reviewed change and retains follow-up context", async ({ page, request }) => {
  const control = "http://127.0.0.1:20241";
  const { workspace } = await (await request.get(control + "/__test/code")).json();
  await page.goto("/projects");
  await page.getByLabel("مسیر پوشهٔ پروژه", { exact: true }).fill(workspace);
  await page.getByRole("button", { name: "باز کردن پروژه", exact: true }).click();
  await expect(page.locator(".project-project-selector")).toContainText("sample-project");
  await expect(page.locator(".project-project-selector")).toHaveAttribute("title", workspace);
  await expect(page.getByLabel("کد اتصال یک‌بارمصرف", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("پیام دربارهٔ پروژه", { exact: true })).toBeEditable();
  await expect(page.getByLabel("مدل Agent").locator('option[value="fixture/combo"]')).toBeAttached();
  await page.getByLabel("مدل Agent").selectOption("fixture/combo");
  await expect(page.locator(".project-inspector")).toHaveCount(0);
  await page.getByLabel("پیام دربارهٔ پروژه", { exact: true }).fill("propose-fixture");
  await page.getByRole("button", { name: "ارسال", exact: true }).click();
  await expect(page.locator(".project-turn").last()).toContainText("پایان پاسخ");
  const review = page.locator(".project-inspector .agent-change-card").last();
  await expect(review).toContainText("app/new.ts");
  await review.locator("summary").click();
  await expect(review.locator(".agent-change-diff")).toContainText("export const fixture = true");
  page.once("dialog", (dialog) => dialog.accept());
  await review.getByRole("button", { name: "تأیید و اعمال", exact: true }).click();
  await expect(review).toContainText("اعمال شده");
  expect((await (await request.get(control + "/__test/file-state")).json()).content).toBe("export const fixture = true;\n");
  expect((await (await request.get(control + "/__test/pending")).json()).pending).toBe(false);
  await page.getByRole("tab", { name: "فایل‌ها", exact: true }).click();
  await page.getByRole("button", { name: "app", exact: true }).click();
  await page.getByRole("button", { name: "new.ts", exact: true }).click();
  await expect(page.locator(".project-file-preview")).toContainText("export const fixture = true");
  await page.getByRole("button", { name: "بستن پنل فایل‌ها", exact: true }).click();
  await page.getByLabel("تنظیمات مدل", { exact: true }).click();
  await page.getByLabel("پیشنهاد تغییر فایل", { exact: true }).uncheck();
  await page.getByLabel("تنظیمات مدل", { exact: true }).click();
  await page.getByLabel("پیام دربارهٔ پروژه", { exact: true }).fill("Explain the previous request");
  await page.getByRole("button", { name: "ارسال", exact: true }).click();
  await expect(page.locator(".project-turn").last()).toContainText("پایان پاسخ");
  const rows = await (await page.request.get("/api/agent/v1/workspaces")).json();
  const saved = await (await page.request.get("/api/agent/v1/tasks?workspaceId=" + rows.workspaces[0].id)).json();
  const latest = await (await page.request.get("/api/agent/v1/tasks/" + saved.tasks[0].taskId)).json();
  expect(latest.previousTaskId).toBe(saved.tasks[1].taskId);
  expect(latest.modelId).toBe("fixture/combo");
  await page.reload();
  await expect(page.locator(".project-answer-text").last()).toContainText("Workspace fixture explained");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("start in the user home, navigate via system root and select a project folder", async ({ page, context }) => {
  await context.addCookies([{ name: "omnidesk-language", value: "en", url: "http://127.0.0.1:3015" }]);
  const folders: Record<string, string[]> = {
    "/": ["Users", "var"],
    "/Users": ["tester"],
    "/Users/tester": ["Desktop", "Documents", "Downloads", "Projects"],
    "/Users/tester/Projects": ["omni-chat", "sample-app"],
    "/Users/tester/Projects/omni-chat": [],
  };
  await page.route("**/api/agent/v1/projects/directories", async (route) => {
    const input = route.request().postDataJSON();
    const current: string = input.path ?? "/Users/tester";
    await route.fulfill({ json: {
      path: current,
      parentPath: current === "/" ? null : current.slice(0, current.lastIndexOf("/")) || "/",
      rootPath: "/", homePath: "/Users/tester", truncated: false,
      folders: (folders[current] ?? []).filter((name) => !input.query || name.includes(input.query)).map((name) => ({ name, path: (current === "/" ? "" : current) + "/" + name })),
    } });
  });
  await page.goto("/projects");
  const browse = page.getByRole("button", { name: "Browse folders", exact: true });
  await expect(browse).toHaveAttribute("aria-expanded", "true");
  const picker = page.locator("#project-folder-picker");
  await expect(picker.getByRole("button", { name: "Desktop", exact: true })).toBeVisible();
  await expect(picker.getByRole("button", { name: "Documents", exact: true })).toBeVisible();
  await expect(picker.getByRole("button", { name: "Downloads", exact: true })).toBeVisible();
  await picker.getByRole("button", { name: "System root", exact: true }).click();
  await expect(picker.getByRole("button", { name: "Users", exact: true })).toBeVisible();
  await expect(picker.getByRole("button", { name: "Select this folder", exact: true })).toBeDisabled();
  await picker.getByRole("button", { name: "Users", exact: true }).click();
  await expect(picker.getByRole("button", { name: "tester", exact: true })).toBeVisible();
  await picker.getByRole("button", { name: "Home folder", exact: true }).click();
  await picker.getByRole("button", { name: "Projects", exact: true }).click();
  await picker.getByLabel("Find a folder in this location", { exact: true }).fill("omni");
  await expect(picker.getByRole("button", { name: "sample-app", exact: true })).toHaveCount(0);
  await picker.getByRole("button", { name: "omni-chat", exact: true }).click();
  await expect(picker.getByRole("navigation")).toContainText("omni-chat");
  await picker.getByRole("button", { name: "Select this folder", exact: true }).click();
  await expect(page.getByLabel("Project folder path", { exact: true })).toHaveValue("/Users/tester/Projects/omni-chat");
  await expect(page.getByLabel("Project folder path", { exact: true })).toBeFocused();
  await expect(browse).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".project-project-selector")).toHaveCount(0);
  await browse.click();
  await page.keyboard.press("Escape");
  await expect(browse).toBeFocused();
  await expect(picker).toHaveCount(0);
});

test("an unavailable model connection keeps typing usable and explains why sending cannot start", async ({ page, context }) => {
  await context.addCookies([{ name: "omnidesk-language", value: "en", url: "http://127.0.0.1:3015" }]);
  const workspaceId = "11111111-1111-4111-8111-111111111111";
  await page.route("**/api/agent/v1/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/session")) return route.fulfill({ json: { connected: true, available: true, managed: true, csrf: "fixture-csrf" } });
    if (url.pathname.endsWith("/workspaces")) return route.fulfill({ json: { workspaces: [{ id: workspaceId, name: "omni-chat", rootPath: "/Users/tester/Projects/omni-chat", readOnly: true }] } });
    if (url.pathname.endsWith("/tasks")) return route.fulfill({ json: { tasks: [] } });
    if (url.pathname.endsWith("/gateway")) return route.fulfill({ json: { configured: false, targets: [] } });
    return route.fulfill({ status: 400, json: { error: { code: "invalid_request" } } });
  });
  await page.route("**/api/connection", (route) => route.fulfill({ json: { revision: "initial", name: "OmniRoute", baseUrl: "", hasApiKey: false, hasManagementKey: false, mode: "mock", managementEnabled: false, source: "empty" } }));
  await page.goto("/projects");
  await expect(page.getByRole("heading", { name: "New session", exact: true })).toBeVisible();
  const input = page.getByLabel("Project message", { exact: true });
  await expect(input).toBeEditable();
  await input.fill("Explain this project");
  const send = page.getByRole("button", { name: "Send", exact: true });
  await expect(send).toBeEnabled();
  const inputBox = await input.boundingBox();
  const projectBox = await page.getByRole("button", { name: "Change project", exact: true }).boundingBox();
  const modelBox = await page.getByLabel("Agent model", { exact: true }).boundingBox();
  expect(projectBox!.y).toBeGreaterThan(inputBox!.y + inputBox!.height);
  expect(modelBox!.y).toBeGreaterThan(inputBox!.y + inputBox!.height);
  await send.click();
  await expect(page.locator(".project-composer").getByRole("alert")).toContainText("Save a live model connection");
  await expect(input).toBeEditable();
  await expect(input).toHaveValue("Explain this project");
  await expect(page.locator(".project-inspector")).toHaveCount(0);
});

test("combo-only gateway inventory can chat without model setup and uses the shared app theme", async ({ page, context }) => {
  await context.addCookies([{ name: "omnidesk-language", value: "en", url: "http://127.0.0.1:3015" }]);
  const workspaceId = "11111111-1111-4111-8111-111111111111";
  const taskId = "22222222-2222-4222-8222-222222222222";
  const revision = "33333333-3333-4333-8333-333333333333";
  let checked = false;
  let sentModel = "";
  let commandCount = 0;
  await page.route("**/api/agent/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname.slice("/api/agent/v1/".length);
    if (endpoint === "session") return route.fulfill({ json: { connected: true, available: true, managed: true, csrf: "fixture-csrf" } });
    if (endpoint === "workspaces") return route.fulfill({ json: { workspaces: [{ id: workspaceId, name: "omni-chat", readOnly: true }] } });
    if (endpoint === "tasks") return route.fulfill({ json: { tasks: [] } });
    if (endpoint === "gateway") return route.fulfill({ json: { configured: true, revision, targets: [{ id: "best-coding", kind: "combo", provider: "combo", status: checked ? "verified" : "unknown" }] } });
    if (endpoint === "gateway/probe") {
      expect(route.request().postDataJSON().modelId).toBe("best-coding");
      checked = true;
      return route.fulfill({ json: { status: "verified" } });
    }
    if (endpoint === "commands") {
      const command = route.request().postDataJSON();
      expect(checked).toBe(true);
      sentModel = command.body.modelId;
      commandCount++;
      return route.fulfill({ json: { accepted: true, taskId } });
    }
    if (endpoint === "tasks/" + taskId) return route.fulfill({ json: { taskId, workspaceId, status: "completed", revision: 1, latestSeq: 0, entryCount: 0, mode: "read", canControl: false, modelId: "best-coding", profileRevision: revision, prompt: "Explain the project", answer: "Combo answered successfully." } });
    if (endpoint === "tasks/" + taskId + "/events") return route.fulfill({ contentType: "text/event-stream", body: "" });
    return route.fulfill({ status: 400, json: { error: { code: "invalid_request" } } });
  });
  await page.goto("/projects");
  const picker = page.getByLabel("Agent model", { exact: true });
  await expect(picker).toHaveValue("best-coding");
  await expect(picker.locator('option[value="best-coding"]')).toBeEnabled();
  expect(await page.locator(".project-session-page").evaluate((element) => {
    const root = getComputedStyle(document.documentElement);
    const session = getComputedStyle(element);
    return ["--background", "--surface", "--surface-raised", "--text", "--border"].every((token) => session.getPropertyValue(token).trim() === root.getPropertyValue(token).trim());
  })).toBe(true);
  await page.getByLabel("Model settings", { exact: true }).click();
  await expect(page.locator("#agent-operator-model")).toHaveCount(0);
  await page.getByLabel("Model settings", { exact: true }).click();
  const input = page.getByLabel("Project message", { exact: true });
  await input.fill("Explain the project");
  await input.press("Shift+Enter");
  await expect(input).toHaveValue("Explain the project\n");
  expect(commandCount).toBe(0);
  await input.fill("Explain the project");
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await input.dispatchEvent("keydown", { key: "Enter", repeat: true });
  expect(commandCount).toBe(0);
  await input.press("Enter");
  await expect(page.locator(".project-answer-text").last()).toContainText("Combo answered successfully.");
  expect(sentModel).toBe("best-coding");
  expect(commandCount).toBe(1);
  await expect(input).toHaveValue("");
  await input.press("Enter");
  expect(commandCount).toBe(1);
  await expect(page.locator(".project-composer").getByRole("alert")).toHaveCount(0);
});
