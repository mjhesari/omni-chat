import { test, expect, go, audit } from "./helpers";

test("connection: invalid URLs, save/cancel, cancel checks and all Mock outcomes", async ({
  page,
}) => {
  await go(page, "/settings/connection");
  const url = page.getByLabel("نشانی پایهٔ درگاه", { exact: true });
  const save = page.getByRole("button", { name: "ذخیرهٔ تنظیمات", exact: true });
  await expect(
    page.getByLabel("کلید API · نمونه", { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByLabel("کلید API · نمونه", { exact: true }),
  ).toHaveAttribute("type", "password");
  for (const invalid of [
    "not-a-url",
    "http://user:password@localhost:9876",
    "http://localhost:9876?key=example",
    "http://localhost:9876#fragment",
  ]) {
    await url.fill(invalid);
    await save.click();
    await expect(page.locator("#connection-url-error")).toBeVisible();
    expect(
      await page.evaluate(() =>
        localStorage.getItem("omnidesk.gateway-settings.v1"),
      ),
    ).toBeNull();
  }
  await url.fill("http://127.0.0.1:9876/v1/");
  await save.click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("omnidesk.gateway-settings.v1") ?? "null",
          )?.baseUrl,
      ),
    )
    .toBe("http://127.0.0.1:9876/v1");
  await url.fill("http://127.0.0.1:9999");
  await page
    .getByRole("button", { name: "انصراف از تغییرات", exact: true })
    .click();
  await expect(url).toHaveValue("http://127.0.0.1:9876/v1");
  const run = page.getByRole("button", {
    name: "اجرای آزمایش Mock",
    exact: true,
  });
  await run.click();
  await page.getByRole("button", { name: "لغو آزمایش", exact: true }).click();
  await expect(page.locator(".gateway-result .status-badge")).toContainText(
    "بررسی‌نشده",
  );
  for (const [scenario, status] of [
    ["connected", "متصل"],
    ["failed", "قطع"],
    ["unknown", "نامشخص"],
    ["empty", "متصل"],
  ]) {
    await page
      .getByLabel("سناریوی نمایشی", { exact: true })
      .selectOption(scenario);
    await run.click();
    await expect(
      page.getByRole("button", { name: "لغو آزمایش", exact: true }),
    ).toBeHidden();
    await expect(page.locator(".gateway-result .status-badge")).toContainText(
      status,
    );
  }
  await audit(page, "connection after test");
  await page.reload();
  await expect(url).toHaveValue("http://127.0.0.1:9876/v1");
  await expect(page.locator(".gateway-result .status-badge")).toContainText(
    "بررسی‌نشده",
  );
});

test("catalog: provider deep-link, combined filters, favorites and comparison cap", async ({
  page,
}) => {
  await go(page, "/gateway/providers");
  await page.getByLabel("جستجوی ارائه‌دهندگان", { exact: true }).fill("Google");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page
    .getByRole("article")
    .getByRole("button", { name: "جزئیات ارائه‌دهنده", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "نمایش مدل‌های این ارائه‌دهنده", exact: true })
    .click();
  await page.waitForURL("**/gateway/models?provider=mock-google");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(
    page.getByLabel("فیلتر ارائه‌دهندهٔ مدل", { exact: true }),
  ).toHaveValue("mock-google");
  await page
    .getByRole("button", { name: "پاک کردن فیلترها", exact: true })
    .click();
  await page
    .getByLabel("فیلتر ارائه‌دهندهٔ مدل", { exact: true })
    .selectOption("mock-openai");
  await page.getByLabel("فیلتر قابلیت مدل", { exact: true }).selectOption("کد");
  await expect(
    page.getByRole("article", { name: "GPT Demo", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "حذف از علاقه‌مندی‌ها؛ GPT Demo",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "افزودن به علاقه‌مندی‌ها؛ GPT Demo",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "پاک کردن فیلترها", exact: true })
    .click();
  for (const name of ["Sonnet Demo", "GPT Demo", "Gemini Demo", "Offline Demo"])
    await page.getByLabel(`مقایسهٔ ${name}`, { exact: true }).check();
  await expect(
    page.getByLabel("مقایسهٔ mock/community", { exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "مقایسهٔ مدل‌ها", exact: true })
    .click();
  await expect(page.locator(".comparison-table thead th")).toHaveCount(5);
  await audit(page, "four-model comparison");
});

test("combos: local validation, persistence, preview cancel/fallback and disabled unknown preview", async ({
  page,
}) => {
  await go(page, "/gateway/combos");
  await page
    .getByRole("button", { name: "کامبوی جدید · Mock", exact: true })
    .click();
  let dialog = page.getByRole("dialog");
  await dialog
    .getByRole("button", { name: "ذخیرهٔ طرح Mock", exact: true })
    .click();
  await expect(dialog.getByRole("alert").first()).toBeVisible();
  await dialog.getByLabel("نام کامبو", { exact: true }).fill("کامبوی QA");
  await dialog
    .getByLabel("استراتژی نمونه", { exact: true })
    .selectOption("fallback");
  await dialog.getByLabel("عضویت Sonnet Demo", { exact: true }).check();
  await dialog.getByLabel("عضویت GPT Demo", { exact: true }).check();
  await dialog
    .getByRole("button", { name: "ذخیرهٔ طرح Mock", exact: true })
    .click();
  await page.reload();
  const card = page.getByRole("article", { name: "کامبوی QA", exact: true });
  await expect(card).toBeVisible();
  await card
    .getByRole("button", { name: "جزئیات و مسیر نمونه", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("سناریوی مسیر نمونه", { exact: true })
    .selectOption("fallback");
  await dialog
    .getByRole("button", { name: "اجرای نمونهٔ مسیر", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "لغو پیش‌نمایش", exact: true })
    .click();
  await expect(dialog.locator(".combo-preview-steps")).toHaveCount(0);
  await dialog
    .getByRole("button", { name: "اجرای نمونهٔ مسیر", exact: true })
    .click();
  await expect(dialog.locator(".combo-preview-steps li")).toHaveCount(2);
  await audit(page, "local combo fallback preview");
  await page.keyboard.press("Escape");
  await page
    .getByRole("article", { name: "Metadata unknown", exact: true })
    .getByRole("button", { name: "جزئیات و مسیر نمونه", exact: true })
    .click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("button", { name: "اجرای نمونهٔ مسیر", exact: true }),
  ).toHaveCount(0);
});
