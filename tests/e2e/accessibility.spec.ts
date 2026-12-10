import {
  test,
  expect,
  go,
  audit,
  trapAndClose,
  checkOverflow,
} from "./helpers";

const routes = [
  "/",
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
  "/qa-missing-route",
];
for (const route of routes) {
  test(`@a11y route ${route}`, async ({ page }) => {
    await go(page, route);
    await expect(page.locator("html")).toHaveAttribute("lang", "fa");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await audit(page, route);
    await checkOverflow(page);
  });
}

test("@a11y model picker: arrows, no result, focus containment and return", async ({
  page,
}) => {
  await go(page, "/chat");
  const trigger = page.getByRole("button", { name: /^انتخاب مدل یا کامبو/ });
  await trigger.click();
  const dialog = page.getByRole("dialog", {
    name: "مدل یا کامبوی شما",
    exact: true,
  });
  const search = dialog.getByLabel("جستجوی مدل یا کامبو", { exact: true });
  await expect(search).toBeFocused();
  await page.keyboard.press("ArrowDown");
  expect(
    await page.evaluate(() => document.activeElement?.getAttribute("role")),
  ).toBe("option");
  await page.keyboard.press("End");
  expect(
    await page.evaluate(
      () => !(document.activeElement as HTMLButtonElement).disabled,
    ),
  ).toBe(true);
  await audit(page, "model picker populated");
  await search.fill("no-matching-model");
  await expect(
    dialog.getByText("مدل یا کامبویی با این عبارت پیدا نشد.", { exact: true }),
  ).toBeVisible();
  await expect(dialog.getByRole("listbox")).toHaveCount(0);
  await audit(page, "model picker empty");
  await trapAndClose(page, dialog, trigger);
});

test("@a11y chat details and help dialogs", async ({ page }) => {
  await go(page, "/chat");
  const trigger = page.getByRole("button", {
    name: "جزئیات و تنظیمات گفتگو",
    exact: true,
  });
  await trigger.click();
  let dialog = page.getByRole("dialog", { name: "جزئیات گفتگو", exact: true });
  await audit(page, "conversation details");
  await dialog.getByLabel("Temperature", { exact: true }).fill("3");
  await dialog
    .getByRole("button", { name: "ذخیرهٔ تنظیمات", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await audit(page, "invalid conversation parameters");
  await trapAndClose(page, dialog, trigger);
  let help = page
    .locator(".topbar")
    .getByRole("button", { name: "دربارهٔ این نسخه", exact: true });
  let returnTarget = help;
  if (!(await help.isVisible())) {
    const menu = page.getByRole("button", {
      name: "باز کردن منوی اصلی",
      exact: true,
    });
    await menu.click();
    help = page
      .getByRole("dialog", { name: "منوی اصلی OmniDesk", exact: true })
      .getByRole("button", { name: /^دربارهٔ این نسخه/ });
    returnTarget = menu;
  }
  await help.click();
  dialog = page.getByRole("dialog", {
    name: "اولین قدم، یک فضای آشنا",
    exact: true,
  });
  await audit(page, "help dialog");
  await trapAndClose(page, dialog, returnTarget);
});

test("@a11y model, provider, comparison and combo dialogs", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await go(page, "/gateway/models");
  await page
    .getByRole("article", { name: "Sonnet Demo", exact: true })
    .getByRole("button", { name: "جزئیات مدل", exact: true })
    .click();
  await audit(page, "model details");
  await trapAndClose(page, page.getByRole("dialog"));
  await page.getByLabel("مقایسهٔ Sonnet Demo", { exact: true }).check();
  await page.getByLabel("مقایسهٔ GPT Demo", { exact: true }).check();
  await page
    .getByRole("button", { name: "مقایسهٔ مدل‌ها", exact: true })
    .click();
  await audit(page, "model comparison");
  await trapAndClose(page, page.getByRole("dialog"));
  await go(page, "/gateway/providers");
  await page
    .getByRole("article", { name: "Google", exact: true })
    .getByRole("button", { name: "جزئیات ارائه‌دهنده", exact: true })
    .click();
  await audit(page, "provider details");
  await trapAndClose(page, page.getByRole("dialog"));
  await go(page, "/gateway/combos");
  await page
    .getByRole("article", { name: "Balanced", exact: true })
    .getByRole("button", { name: "جزئیات و مسیر نمونه", exact: true })
    .click();
  await audit(page, "combo details");
  await trapAndClose(page, page.getByRole("dialog"));
  await page
    .getByRole("button", { name: "کامبوی جدید · Mock", exact: true })
    .click();
  await audit(page, "combo editor");
  await trapAndClose(page, page.getByRole("dialog"));
});

test("@a11y request details, hidden payload and preference reset", async ({
  page,
}) => {
  await go(page, "/logs");
  const trigger = page.getByRole("button", {
    name: "جزئیات درخواست mock-req-0003",
    exact: true,
  });
  await trigger.click();
  let dialog = page.getByRole("dialog");
  await expect(dialog.locator("pre")).toHaveCount(0);
  await audit(page, "request details");
  await dialog
    .getByRole("button", { name: "نمایش محتوای نمونه", exact: true })
    .click();
  await expect(dialog.locator("pre")).toHaveCount(2);
  await audit(page, "request payload revealed");
  await trapAndClose(page, dialog, trigger);
  await trigger.click();
  await expect(page.getByRole("dialog").locator("pre")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await go(page, "/settings");
  const reset = page.getByRole("button", {
    name: "بازگردانی پیش‌فرض‌ها",
    exact: true,
  });
  await reset.click();
  dialog = page.getByRole("dialog", {
    name: "بازگردانی ترجیحات؟",
    exact: true,
  });
  await audit(page, "preference reset");
  await trapAndClose(page, dialog, reset);
});

test("@a11y sidebar, skip link, reduced motion and hover contrast", async ({
  page,
  isMobile,
}) => {
  await go(page, "/chat");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "رفتن به محتوای اصلی", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  if (isMobile) {
    const trigger = page.getByRole("button", {
      name: "باز کردن منوی اصلی",
      exact: true,
    });
    await trigger.click();
    await audit(page, "mobile navigation");
    await trapAndClose(
      page,
      page.getByRole("dialog", { name: "منوی اصلی OmniDesk", exact: true }),
      trigger,
    );
  } else {
    await page
      .getByRole("button", { name: "جمع کردن نوار کناری", exact: true })
      .click();
    await audit(page, "collapsed navigation");
  }
  await go(page, "/settings/connection");
  const primary = page.getByRole("button", {
    name: "ذخیره و اعمال",
    exact: true,
  });
  await primary.hover();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const colors = await primary.evaluate((element) => {
    const style = getComputedStyle(element);
    return { foreground: style.color, background: style.backgroundColor };
  });
  function luminance(color: string) {
    const values = color
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map(Number)
      .map((value) => value / 255)
      .map((value) =>
        value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
      );
    return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
  }
  const fg = luminance(colors.foreground),
    bg = luminance(colors.background);
  expect(
    (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05),
  ).toBeGreaterThanOrEqual(4.5);
});
