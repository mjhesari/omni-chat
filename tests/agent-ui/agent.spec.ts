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
      name: "پروژه‌های محلی",
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await page.getByLabel("کد اتصال یک‌بارمصرف", { exact: true }).fill(code);
  await page
    .getByRole("button", { name: "جفت‌سازی مرورگر", exact: true })
    .click();
  await expect(
    page.getByText("منتظر تأیید در ترمینال…", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      (await request.get("http://127.0.0.1:20241/__test/approve")).status(),
    )
    .toBe(200);
  await expect(page.getByText("sample-project", { exact: true })).toBeVisible();
  await expect(page.locator(".agent-tree")).not.toContainText(".env.local");
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain(code);
  const csrfState = await (
    await page.request.get("/api/agent/v1/session")
  ).json();
  expect(JSON.stringify(csrfState)).not.toContain("accessToken");
  await page.getByRole("button", { name: "app", exact: true }).click();
  await page.getByRole("button", { name: "page.tsx", exact: true }).click();
  await expect(page.locator(".agent-file pre")).toContainText(
    "Workspace fixture",
  );
  await page.getByLabel("جستجو در کد پروژه", { exact: true }).fill("fixture");
  await page.getByRole("button", { name: "جستجو", exact: true }).click();
  await expect(page.locator(".agent-match")).toContainText("page.tsx");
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
  await page.getByRole("button", { name: "قطع اتصال", exact: true }).click();
  await expect(
    page.getByLabel("کد اتصال یک‌بارمصرف", { exact: true }),
  ).toBeVisible();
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
      name: "Local projects",
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await page.getByText("Start the Local Agent", { exact: true }).click();
  await expect(page.locator(".agent-setup pre")).toContainText(
    "npm run build:agent",
  );
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  expect(
    await page
      .locator(".agent-connect-intro")
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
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
