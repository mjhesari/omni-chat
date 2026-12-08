import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
const origin = "http://127.0.0.1:3014";
async function audit(page: Page) {
  const result = await new AxeBuilder({ page }).analyze();
  expect(
    result.violations.map(({ id, nodes }) => ({
      id,
      elements: nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test.beforeEach(async ({ request }) => {
  await request.post("http://127.0.0.1:20130/__test/state", {
    data: { mode: "normal" },
  });
  const safe = await (await request.get("/api/connection")).json();
  const response = await request.post("/api/connection", {
    headers: { Origin: origin },
    data: {
      revision: safe.revision,
      name: "OmniRoute",
      baseUrl: "http://127.0.0.1:20130",
      apiKey: "fixture-inference",
      managementKey: "fixture-management",
      mode: "gateway",
      managementEnabled: true,
    },
  });
  expect(response.status()).toBe(200);
});
test("save, test and reload an env-free connection without exposing keys", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/settings/connection");
  const chatKey = page.getByLabel("کلید چت", { exact: true });
  await expect(chatKey).toHaveValue("");
  await expect(chatKey).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "بررسی اتصال", exact: true }).click();
  await expect(page.getByText("دسترسی تأیید شد", { exact: true })).toHaveCount(
    2,
  );
  const name = page.getByLabel("نام اتصال", { exact: true });
  await name.fill("My saved connection");
  await page
    .getByRole("button", { name: "ذخیره و اعمال", exact: true })
    .click();
  await expect(page.locator(".connection-summary strong")).toHaveText(
    "My saved connection",
  );
  await page.reload();
  await expect(name).toHaveValue("My saved connection");
  await expect(chatKey).toHaveValue("");
  const safe = await (await page.request.get("/api/connection")).json();
  expect(safe.source).toBe("app");
  expect(JSON.stringify(safe)).not.toContain("fixture-");
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain("fixture-");
  await name.fill("Discard me");
  await page.getByRole("button", { name: "لغو تغییرات", exact: true }).click();
  await expect(name).toHaveValue("My saved connection");
  await audit(page);
  await page.goto("/gateway/models");
  await expect(page.locator(".catalog-model-card")).toHaveCount(2);
  expect(errors).toEqual([]);
});
test("English persists, switches direction, and covers live cards, settings and navigation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/settings");
  await page.getByLabel("زبان رابط", { exact: true }).selectOption("en");
  await page
    .getByRole("button", { name: "ذخیرهٔ ترجیحات", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await page.reload();
  await expect(
    page.getByLabel("Interface language", { exact: true }),
  ).toHaveValue("en");
  for (const route of [
    "/chat",
    "/gateway",
    "/gateway/models",
    "/gateway/combos",
    "/gateway/providers",
    "/analytics",
    "/logs",
    "/settings/connection",
    "/settings/appearance",
    "/settings/capabilities",
    "/chats",
    "/prompts",
  ]) {
    await page.goto(route);
    await expect(page.locator("main h1")).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    if (
      route.startsWith("/gateway") ||
      route === "/analytics" ||
      route === "/logs"
    )
      await expect(
        page.getByRole("button", { name: "Refresh", exact: true }),
      ).toBeEnabled();
    if (route === "/settings/connection")
      await expect(
        page.getByLabel("Connection name", { exact: true }),
      ).toBeVisible();
    expect(await page.locator("main h1").innerText()).not.toMatch(
      /[\u0600-\u06ff]/,
    );
    await audit(page);
    if (route === "/gateway/models") {
      await expect(page.locator("main")).toContainText("vendor/model");
      await page
        .getByRole("button", { name: "Model details", exact: true })
        .first()
        .click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await audit(page);
      await page.keyboard.press("Escape");
    }
  }
  await page.goto("/settings");
  await page
    .getByLabel("Interface language", { exact: true })
    .selectOption("fa");
  await page
    .getByRole("button", { name: "Save preferences", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(errors).toEqual([]);
});

test("live model cards preserve favorites and compare recorded facts", async ({
  page,
}) => {
  await page.goto("/gateway/models");
  const cards = page.locator(".catalog-model-card");
  await expect(cards).toHaveCount(2);
  await page
    .getByRole("button", { name: "افزودن به علاقه‌مندی‌ها", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "فقط علاقه‌مندی‌ها", exact: true })
    .click();
  await expect(cards).toHaveCount(1);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "حذف از علاقه‌مندی‌ها", exact: true }),
  ).toHaveCount(1);
  await cards.nth(0).getByRole("checkbox").check();
  await cards.nth(1).getByRole("checkbox").check();
  await page.getByRole("button", { name: /مقایسهٔ مدل‌ها/ }).click();
  await expect(page.getByRole("dialog")).toContainText("vendor/model");
  await expect(page.getByRole("dialog")).toContainText("vendor/second");
  await audit(page);
});
