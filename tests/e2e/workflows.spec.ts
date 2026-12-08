import { test, expect, go, audit, workspace, checkOverflow } from "./helpers";
import type { Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const field = (page: Page, name: string) =>
  name === "پیام شما"
    ? page.getByRole("textbox", { name, exact: true })
    : page.getByLabel(name, { exact: true });

test("chat: IME/newline, stop, error/retry, Markdown, empty response and persistence", async ({
  page,
}) => {
  await go(page, "/chat");
  const composer = field(page, "پیام شما");
  await composer.fill("نمونه کد TypeScript");
  await composer.press("Shift+Enter");
  await expect(composer).toHaveValue("نمونه کد TypeScript\n");
  await composer.dispatchEvent("keydown", {
    key: "Enter",
    isComposing: true,
    keyCode: 229,
  });
  await expect(
    page.getByRole("article", { name: "پاسخ دستیار", exact: true }),
  ).toHaveCount(0);
  await composer.press("Enter");
  await expect(button(page, "توقف پاسخ")).toBeVisible();
  await button(page, "توقف پاسخ").click();
  await expect(page.locator(".message-status")).toHaveText("متوقف شد");
  await button(page, "تولید مجدد").click();
  await expect(page.locator(".streaming-indicator")).toHaveCount(0);
  await expect(page.locator(".message-markdown pre code")).toContainText(
    "function add",
  );
  await audit(page, "populated code conversation");
  const code = page.getByRole("region", { name: /^کد / }).first();
  if (
    await code.evaluate((element) => element.scrollWidth > element.clientWidth)
  ) {
    await code.focus();
    await code.press("ArrowRight");
    await expect
      .poll(() => code.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);
  }
  await button(page, "جزئیات و تنظیمات گفتگو").click();
  const details = page.getByRole("dialog");
  await details.getByLabel("آزمایش حالت پاسخ بعدی").selectOption("error");
  await details
    .getByRole("button", { name: "ذخیرهٔ تنظیمات", exact: true })
    .click();
  await composer.fill("یک سؤال دیگر");
  await button(page, "ارسال پیام").click();
  await expect(page.locator(".message-error")).toBeVisible();
  await button(page, "تلاش دوباره").click();
  await expect(page.locator(".message-error")).toHaveCount(0);
  await expect(page.locator(".streaming-indicator")).toHaveCount(0);
  await audit(page, "populated table conversation");
  await button(page, "جزئیات و تنظیمات گفتگو").click();
  await details.getByLabel("آزمایش حالت پاسخ بعدی").selectOption("empty");
  await details
    .getByRole("button", { name: "ذخیرهٔ تنظیمات", exact: true })
    .click();
  await composer.fill("پاسخ خالی نمونه");
  await button(page, "ارسال پیام").click();
  await expect(page.locator(".empty-response")).toContainText("خالی");
  await expect
    .poll(
      async () =>
        (await workspace(page))?.conversations
          .find((conversation) =>
            conversation.messages.some(
              (message) => message.content === "پاسخ خالی نمونه",
            ),
          )
          ?.messages.at(-1)?.status,
    )
    .toBe("complete");
  await page.reload();
  await expect(composer).toBeEnabled();
  await expect(page.locator(".empty-response")).toContainText("خالی");
});

test("history: rename validation, pin, archive/restore, confirmed delete and persistence", async ({
  page,
}) => {
  await go(page, "/chats");
  let row = page.getByRole("article", {
    name: "اولین قدم با TypeScript",
    exact: true,
  });
  await row
    .getByRole("button", {
      name: "تغییر نام اولین قدم با TypeScript",
      exact: true,
    })
    .click();
  let dialog = page.getByRole("dialog");
  await field(page, "نام گفتگو").fill(" ");
  await dialog.getByRole("button", { name: "ذخیرهٔ نام", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await audit(page, "invalid rename");
  await field(page, "نام گفتگو").fill("گفتگوی QA");
  await dialog.getByRole("button", { name: "ذخیرهٔ نام", exact: true }).click();
  row = page.getByRole("article", { name: "گفتگوی QA", exact: true });
  await row
    .getByRole("button", { name: "سنجاق کردن گفتگوی QA", exact: true })
    .click();
  await expect(
    row.getByRole("button", { name: "برداشتن سنجاق گفتگوی QA", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await row
    .getByRole("button", { name: "بایگانی گفتگوی QA", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await audit(page, "archive confirmation");
  await dialog
    .getByRole("button", { name: "تأیید بایگانی", exact: true })
    .click();
  await expect(row).toHaveCount(0);
  await page
    .getByRole("group", { name: "فیلتر گفتگوها", exact: true })
    .getByRole("button", { name: /^بایگانی/ })
    .click();
  row = page.getByRole("article", { name: "گفتگوی QA", exact: true });
  await row
    .getByRole("button", { name: "بازگردانی گفتگوی QA", exact: true })
    .click();
  await page
    .getByRole("group", { name: "فیلتر گفتگوها", exact: true })
    .getByRole("button", { name: /^همه/ })
    .click();
  await row.getByRole("button", { name: "حذف گفتگوی QA", exact: true }).click();
  await audit(page, "delete confirmation");
  await page.keyboard.press("Escape");
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "حذف گفتگوی QA", exact: true }).click();
  await button(page, "تأیید حذف گفتگو").click();
  await expect
    .poll(async () =>
      (await workspace(page))?.conversations.some(
        (conversation) => conversation.title === "گفتگوی QA",
      ),
    )
    .toBe(false);
  await page.reload();
  await expect(page.locator(".collection-loading")).toHaveCount(0);
  await expect(row).toHaveCount(0);
});

test("prompt library: create/edit/cancel, filter, copy feedback, use and confirmed delete", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await go(page, "/prompts");
  await button(page, "پرامپت جدید").click();
  let dialog = page.getByRole("dialog");
  await button(page, "ذخیرهٔ پرامپت").click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await field(page, "عنوان").fill("پرامپت QA");
  await field(page, "متن پرامپت").fill("  متن دقیق\nبرای آزمایش ");
  await field(page, "دسته‌بندی").selectOption("coding");
  await audit(page, "prompt editor");
  await button(page, "ذخیرهٔ پرامپت").click();
  let card = page.getByRole("article", { name: "پرامپت QA", exact: true });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "کپی پرامپت", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("  متن دقیق\nبرای آزمایش ");
  await card
    .getByRole("button", { name: "ویرایش پرامپت QA", exact: true })
    .click();
  await field(page, "عنوان").fill("نام لغوشده");
  await page.keyboard.press("Escape");
  await expect(card).toBeVisible();
  await page
    .getByRole("group", { name: "فیلتر دسته‌بندی پرامپت", exact: true })
    .getByRole("button", { name: "برنامه‌نویسی", exact: true })
    .click();
  await field(page, "جستجوی پرامپت‌ها").fill("پرامپت QA");
  await expect(page.getByRole("article")).toHaveCount(1);
  await card
    .getByRole("button", { name: "استفاده در چت", exact: true })
    .click();
  await page.waitForURL("**/chat");
  await expect(field(page, "پیام شما")).toHaveValue("  متن دقیق\nبرای آزمایش ");
  await expect(
    page.getByRole("article", { name: "پیام شما", exact: true }),
  ).toHaveCount(0);
  await go(page, "/prompts");
  card = page.getByRole("article", { name: "پرامپت QA", exact: true });
  await card
    .getByRole("button", { name: "حذف پرامپت پرامپت QA", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await audit(page, "prompt delete confirmation");
  await dialog
    .getByRole("button", { name: "تأیید حذف پرامپت", exact: true })
    .click();
  await expect(card).toHaveCount(0);
});

test("catalog and observability: loading, error, empty, unavailable and stale-load cancellation", async ({
  page,
}) => {
  await go(page, "/gateway/models");
  const scenario = field(page, "حالت نمایشی فهرست");
  await scenario.selectOption("error");
  await expect(
    page.getByRole("heading", {
      name: "در حال خواندن فهرست نمونه…",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "فهرست آماده نشد", exact: true }),
  ).toBeVisible();
  await audit(page, "catalog error");
  await button(page, "تلاش دوباره").click();
  await expect(
    page.getByRole("article", { name: "Sonnet Demo", exact: true }),
  ).toBeVisible();
  await scenario.selectOption("empty");
  await expect(page.locator(".catalog-loading")).toHaveCSS("opacity", "1");
  await expect(page.locator(".catalog-loading")).toHaveCount(0);
  await expect(page.getByRole("article")).toHaveCount(0);
  await audit(page, "catalog empty");
  await scenario.selectOption("error");
  await scenario.selectOption("normal");
  await expect(page.getByRole("article")).toHaveCount(5);
  await go(page, "/analytics");
  const report = field(page, "حالت نمایشی پایش");
  await report.selectOption("unavailable");
  await expect(
    page.getByRole("heading", { name: "دادهٔ پایش در دسترس نیست", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".observation-kpis")).toHaveCount(0);
  await audit(page, "observability unavailable");
  await report.selectOption("empty");
  await expect(
    page.getByRole("heading", { name: "هنوز درخواستی ثبت نشده", exact: true }),
  ).toBeVisible();
  await report.selectOption("error");
  await expect(
    page.getByRole("heading", { name: "گزارش آماده نشد", exact: true }),
  ).toBeVisible();
  await report.selectOption("normal");
  await expect(
    page
      .getByRole("article", { name: "درخواست‌ها", exact: true })
      .locator("strong"),
  ).toHaveText("۳۶");
});

test("analytics/logs: ranges, filters, custom dates, pagination and missing versus zero", async ({
  page,
}) => {
  await go(page, "/analytics");
  const kpi = (name: string) =>
    page.getByRole("article", { name, exact: true }).locator("strong");
  await expect(kpi("درخواست‌ها")).toHaveText("۳۶");
  await field(page, "بازهٔ زمانی").selectOption("24h");
  await expect(kpi("درخواست‌ها")).toHaveText("۶");
  await field(page, "بازهٔ زمانی").selectOption("custom");
  await field(page, "تاریخ شروع").fill("2026-12-06");
  await field(page, "تاریخ پایان").fill("2026-12-06");
  await expect(kpi("درخواست‌ها")).toHaveText("۵");
  await field(page, "تاریخ شروع").fill("2026-12-07");
  await expect(page.locator("#request-date-error")).toBeVisible();
  await audit(page, "invalid date range");
  await button(page, "پاک کردن فیلترها").click();
  await field(page, "جستجوی شناسهٔ درخواست").fill("mock-req-0012");
  await expect(kpi("توکن ثبت‌شده")).toHaveText("در دسترس نیست");
  await expect(kpi("میانگین تأخیر")).toHaveText("در دسترس نیست");
  await field(page, "جستجوی شناسهٔ درخواست").fill("mock-req-0014");
  await expect(kpi("میانگین تأخیر")).toHaveText("۰");
  await expect(kpi("نرخ خطا")).toHaveText("در دسترس نیست");
  await go(page, "/logs");
  await expect(page.locator(".observation-requests tbody tr")).toHaveCount(20);
  await button(page, "بعدی").click();
  await expect(page.locator(".observation-requests tbody tr")).toHaveCount(16);
  await field(page, "فیلتر وضعیت درخواست").selectOption("error");
  await expect(button(page, "قبلی")).toBeDisabled();
  await expect(page.locator(".observation-requests tbody tr")).toHaveCount(3);
});

test("saved preferences: draft scope, defaults and corrupt storage fallback", async ({
  page,
}) => {
  await go(page, "/chat");
  await field(page, "پیام شما").fill("پیش‌نویس قبلی");
  await expect
    .poll(
      async () =>
        (await workspace(page))?.conversations.find(
          (conversation) => conversation.id === "initial",
        )?.draft,
    )
    .toBe("پیش‌نویس قبلی");
  await go(page, "/settings");
  await field(page, "نام فضای کاری").fill("میز QA");
  await field(page, "مدل یا کامبوی پیش‌فرض").selectOption("mock/gpt");
  await field(page, "Temperature").fill("0");
  await page
    .locator(".settings-nav")
    .getByRole("link", { name: "ظاهر", exact: true })
    .click();
  await field(page, "اندازهٔ متن").selectOption("large");
  await field(page, "کاهش حرکت‌ها").check();
  await expect(page.locator("html")).toHaveAttribute(
    "data-text-size",
    "standard",
  );
  await button(page, "ذخیرهٔ ترجیحات").click();
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await go(page, "/chat");
  await expect(field(page, "پیام شما")).toHaveValue("پیش‌نویس قبلی");
  await button(page, "شروع گفتگوی جدید").click();
  await expect
    .poll(async () => {
      const data = await workspace(page);
      return data?.conversations.find(
        (conversation) => conversation.id === data.activeId,
      )?.parameters.temperature;
    })
    .toBe(0);
  await page.evaluate(() =>
    localStorage.setItem("omnidesk.preferences.v1", "{invalid-preferences"),
  );
  await page.reload();
  await expect(page.locator(".storage-notice")).toContainText(
    "قابل خواندن نیستند",
  );
  await expect(field(page, "پیام شما")).toBeEnabled();
  expect(
    await page.evaluate(() => localStorage.getItem("omnidesk.preferences.v1")),
  ).toBe("{invalid-preferences");
});

test("responsive routes, text sizes and keyboard focus at 320–1440px", async ({
  page,
  isMobile,
}) => {
  test.skip(
    isMobile,
    "This test explicitly exercises its own desktop/mobile widths.",
  );
  test.setTimeout(180_000);
  const routes = [
    "/chat",
    "/chats",
    "/prompts",
    "/gateway",
    "/gateway/providers",
    "/gateway/models",
    "/gateway/combos",
    "/analytics",
    "/logs",
    "/settings",
    "/settings/appearance",
    "/settings/capabilities",
    "/settings/connection",
  ];
  for (const size of ["standard", "large"]) {
    await go(page, "/settings/appearance");
    await field(page, "اندازهٔ متن").selectOption(size);
    if (size === "large") await button(page, "ذخیرهٔ ترجیحات").click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", size);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await go(page, route);
        await checkOverflow(page);
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await go(page, "/settings");
  await field(page, "نام فضای کاری").focus();
  for (const key of ["Tab", "Shift+Tab"])
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press(key);
      const obscured = await page.evaluate(() => {
        const element = document.activeElement;
        if (
          !(element instanceof HTMLElement) ||
          !element.matches("input,select,textarea,button,a")
        )
          return false;
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        );
        return !!hit && !element.contains(hit);
      });
      expect(obscured, `${key}: focused control is visible`).toBe(false);
    }
});
