import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
test("BFF requires origin, session and CSRF for all agent actions", async ({
  request,
}) => {
  expect((await request.get("/api/agent/v1/workspaces")).status()).toBe(401);
  expect(
    (
      await request.get("/api/agent/v1/session", {
        headers: { Origin: "https://other.invalid" },
      })
    ).status(),
  ).toBe(403);
  await request.get("/api/agent/v1/session");
  expect(
    (
      await request.post("/api/agent/v1/pairing/redeem", {
        headers: { Origin: "http://127.0.0.1:3015" },
        data: { code: "invalid" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/agent/v1/commands", {
        headers: { Origin: "https://other.invalid" },
        data: {},
      })
    ).status(),
  ).toBe(403);
});
test("pair only after local confirmation, inspect files, search and recover event stream", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const { code } = await (
    await request.get("http://127.0.0.1:20241/__test/code")
  ).json();
  await page.goto("/projects");
  await expect(
    page.getByRole("heading", {
      name: "پروژه‌ها",
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await page.getByText("اتصال به عامل از پیش اجراشده", { exact: true }).click();
  await page.getByLabel("کد اتصال یک‌بارمصرف", { exact: true }).fill(code);
  await page
    .getByRole("button", { name: "اتصال عامل", exact: true })
    .click();
  await expect
    .poll(async () =>
      (await request.get("http://127.0.0.1:20241/__test/approve")).status(),
    )
    .toBe(200);
  await expect(page.locator(".project-project-selector")).toContainText("sample-project");
  await page.getByRole("button", { name: "نمایش فایل‌های پروژه", exact: true }).click();
  await page.getByRole("tab", { name: "فایل‌ها", exact: true }).click();
  await expect(page.locator(".project-file-list")).not.toContainText(".env.local");
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain(code);
  const csrfState = await (
    await page.request.get("/api/agent/v1/session")
  ).json();
  expect(JSON.stringify(csrfState)).not.toContain("accessToken");
  await page.getByRole("button", { name: "app", exact: true }).click();
  await page.getByRole("button", { name: "page.tsx", exact: true }).click();
  await expect(page.locator(".project-file-preview pre")).toContainText(
    "Workspace fixture",
  );
  await page.getByLabel("جستجو در کد", { exact: true }).fill("fixture");
  await page.getByRole("button", { name: "جستجو", exact: true }).click();
  await expect(page.locator(".project-file-list")).toContainText("page.tsx");
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("projects-paired.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "بررسی ساختار پروژه", exact: true })
    .click();
  await expect(page).toHaveURL(/\/agent\//);
  await expect(page.locator(".agent-task-card").getByRole("status")).toHaveText(
    "بررسی کامل شد",
  );
  await page.reload();
  await expect(page.locator(".agent-task-card").getByRole("status")).toHaveText(
    "بررسی کامل شد",
  );
  await expect(page.locator(".agent-timeline li")).toHaveCount(3);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
  await page.getByRole("link", { name: "پروژه‌ها", exact: true }).click();
  await page.getByRole("button", { name: "بستن پروژه", exact: true }).click();
  await expect(page.getByLabel("مسیر پوشهٔ پروژه", { exact: true })).toBeVisible();
  expect((await page.request.get("/api/agent/v1/workspaces")).status()).toBe(
    401,
  );
});

test("English setup remains readable on desktop and mobile", async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: "omnidesk-language", value: "en", url: "http://127.0.0.1:3015" },
  ]);
  await page.goto("/projects");
  await expect(
    page.getByRole("heading", {
      name: "Projects",
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Project folder path", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open project", exact: true })).toBeDisabled();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("projects-english.png"),
    fullPage: true,
  });
});

test("failed inspection history is replayed, while a fresh inspection shows honest partial coverage", async ({ page, context }) => {
  await context.addCookies([{ name: "omnidesk-language", value: "en", url: "http://127.0.0.1:3015" }]);
  const oldId = "55555555-5555-4555-8555-555555555555";
  const newId = "66666666-6666-4666-8666-666666666666";
  const workspaceId = "77777777-7777-4777-8777-777777777777";
  let starts = 0;
  const inspection = { entryCount: 603, files: 600, directories: 3, visitedDirectories: 4, truncated: true, limits: ["time"], skippedDirectories: 1, skipped: [{ path: "src/deep", code: "limit_exceeded" }] };
  await page.route("**/api/agent/v1/**", async (route) => {
    const endpoint = new URL(route.request().url()).pathname.slice("/api/agent/v1/".length);
    if (endpoint === "session") return route.fulfill({ json: { connected: true, available: true, managed: true, csrf: "fixture" } });
    if (endpoint === "commands") {
      expect(route.request().postDataJSON().body).toEqual({ type: "task.start", mode: "inspect" });
      starts++;
      return route.fulfill({ json: { accepted: true, taskId: newId } });
    }
    const id = endpoint.includes(oldId) ? oldId : newId;
    const old = id === oldId;
    if (endpoint.endsWith("/events")) {
      const bodies = old
        ? [{ type: "task.status", status: "queued" }, { type: "task.status", status: "running" }, { type: "inspection.progress", entryCount: 500 }, { type: "task.status", status: "failed" }]
        : [{ type: "task.status", status: "queued" }, { type: "task.status", status: "running" }, { type: "task.completed", entryCount: 603, inspection }];
      return route.fulfill({ contentType: "text/event-stream", body: bodies.map((body, index) => "data: " + JSON.stringify({ protocol: "omnidesk.agent/1", taskId: id, workspaceId, seq: index + 1, at: "2026-12-15T12:00:00Z", body }) + "\n\n").join("") });
    }
    if (endpoint === "tasks/" + id) return route.fulfill({ json: { taskId: id, workspaceId, mode: "inspect", status: old ? "failed" : "completed", revision: 1, latestSeq: old ? 4 : 3, entryCount: old ? 500 : 603, canControl: false, ...(old ? {} : { inspection }) } });
    return route.fulfill({ status: 400, json: { error: { code: "invalid_request" } } });
  });
  await page.goto("/agent/" + oldId);
  await expect(page.locator(".agent-task-card [role=status]")).toHaveText("Inspection failed");
  await expect(page.locator(".agent-task-card")).toContainText("This earlier run failed without recording error details");
  await page.getByRole("button", { name: "Refresh status", exact: true }).click();
  await expect(page.locator(".agent-timeline li")).toHaveCount(4);
  expect(starts).toBe(0);
  await page.getByRole("button", { name: "Start fresh inspection", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("/agent/" + newId + "$"));
  await expect(page.locator(".agent-task-card [role=status]")).toHaveText("Partial inspection complete");
  await expect(page.locator(".agent-inspection-summary")).toContainText("Only part of the structure was inspected");
  await expect(page.locator(".agent-inspection-summary")).toContainText("Time budget");
  await expect(page.locator(".agent-inspection-summary dd").first()).toHaveText("600");
  expect(starts).toBe(1);
});
