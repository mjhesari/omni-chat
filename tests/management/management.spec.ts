import {
  test,
  expect,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
const errors = new WeakMap<Page, string[]>();
async function state(request: APIRequestContext) {
  return (await request.get("http://127.0.0.1:20130/__test/state")).json();
}
async function setMode(request: APIRequestContext, mode: string) {
  await request.post("http://127.0.0.1:20130/__test/state", {
    data: { mode, reset: false },
  });
}
async function go(page: Page, route: string) {
  await page.goto(route);
  await expect(page.locator("main h1")).toHaveCount(1);
  if (route === "/settings/connection")
    await expect(page.getByLabel("نام اتصال", { exact: true })).toBeVisible();
  else
    await expect(
      page.getByRole("button", { name: "تازه‌سازی", exact: true }),
    ).toBeEnabled();
}
test.beforeEach(async ({ page, request }) => {
  await request.post("http://127.0.0.1:20130/__test/state", {
    data: { mode: "normal" },
  });
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (error) => list.push(error.message));
});
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

test("write BFF rejects cross-origin requests and credential fields", async ({
  request,
}) => {
  const cross = await request.post("/api/management/actions", {
    headers: { Origin: "https://other.invalid" },
    data: { kind: "combo-delete" },
  });
  expect(cross.status()).toBe(403);
  const invalid = await request.post("/api/management/actions", {
    headers: { Origin: "http://127.0.0.1:3013" },
    data: {
      kind: "provider-update",
      id: "connection-0",
      confirmation: "connection-0",
      value: { apiKey: "PRIVATE" },
    },
  });
  expect(invalid.status()).toBe(400);
  expect((await state(request)).writes).toHaveLength(0);
});

test("inventory reads every page, strips secrets, and starts chat only with exact invocation ID", async ({
  page,
  request,
}) => {
  await go(page, "/gateway");
  await expect(page.locator("main")).toContainText("۱۰۴");
  const response = await page.request.get("/api/management/catalog");
  const value = await response.json();
  expect(value.connections).toHaveLength(104);
  expect(JSON.stringify(value)).not.toContain("PRIVATE");
  await go(page, "/gateway/models");
  await page
    .getByRole("button", { name: "گفتگو با مدل", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.locator(".model-trigger")).toContainText("vendor/model");
  expect((await state(request)).writes).toHaveLength(0);
});

test("denied management is visible without Mock fallback while inference remains available", async ({
  page,
  request,
}) => {
  await setMode(request, "denied");
  await go(page, "/gateway/models");
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "دسترسی لازم",
  );
  await expect(page.locator("main")).not.toContainText("Demo");
  await setMode(request, "normal");
  await page.getByRole("button", { name: "تلاش دوباره", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "گفتگو با مدل", exact: true }).first(),
  ).toBeEnabled();
});

test("aggregates stay independent of paged logs; text reveal and recorded trace are explicit", async ({
  page,
  request,
}) => {
  await go(page, "/analytics");
  await expect(page.locator("main")).toContainText("۱۲۰");
  await page.getByLabel("بازه", { exact: true }).selectOption("7d");
  await page.getByRole("button", { name: "اعمال بازه", exact: true }).click();
  await expect
    .poll(async () =>
      (await state(request)).requests.some(
        (path: string) =>
          path.includes("range=7d") && path.includes("startDate="),
      ),
    )
    .toBe(true);
  await go(page, "/logs");
  await expect(page.locator("tbody tr")).toHaveCount(20);
  expect((await state(request)).detailReads).toBe(0);
  await page.getByRole("button", { name: "بعدی", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await page
    .getByRole("button", { name: /جزئیات درخواست/ })
    .first()
    .click();
  expect((await state(request)).detailReads).toBe(0);
  await page
    .getByRole("button", { name: "نمایش محتوای متن", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "متن پاسخ", exact: true }),
  ).toContainText("Recorded answer");
  await expect(page.getByRole("dialog")).not.toContainText(
    "fixture-management",
  );
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: /جزئیات درخواست/ })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "نمایش محتوای متن", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByLabel("شناسهٔ اجرای کامبو", { exact: true })
    .fill("combo-test");
  await page
    .getByRole("button", { name: "دریافت مسیر ثبت‌شده", exact: true })
    .click();
  await expect(page.locator("main")).toContainText("dispatched");
});

test("combo create/update/delete uses review, preserves advanced config and requires exact delete name", async ({
  page,
  request,
}) => {
  await go(page, "/gateway/combos");
  await page
    .getByRole("button", { name: "ساخت کامبو روی درگاه", exact: true })
    .click();
  await page.getByLabel("نام کامبو", { exact: true }).fill("qa-created");
  await page
    .getByLabel("مدل مرحلهٔ 1", { exact: true })
    .selectOption("vendor/model");
  await page
    .getByRole("button", { name: "بازبینی تغییرات", exact: true })
    .click();
  expect((await state(request)).writes).toHaveLength(0);
  await page
    .getByRole("button", { name: "تأیید و ثبت روی درگاه", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "qa-created", exact: true }),
  ).toBeVisible();
  expect((await state(request)).writes).toHaveLength(1);
  const original = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "live-combo", exact: true }),
  });
  await original
    .getByRole("button", { name: "ویرایش کامبو", exact: true })
    .click();
  await page.getByLabel("توضیح", { exact: true }).fill("Description updated");
  await page
    .getByRole("button", { name: "بازبینی تغییرات", exact: true })
    .click();
  await page
    .getByRole("button", { name: "تأیید و ثبت روی درگاه", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const after = await state(request);
  expect(
    after.combos.find((row: { id: string }) => row.id === "combo-1").config,
  ).toEqual({ futureSetting: "PRESERVE" });
  expect(after.writes[1].body).toEqual({ description: "Description updated" });
  const created = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "qa-created", exact: true }),
  });
  await created.getByRole("button", { name: "حذف کامبو", exact: true }).click();
  await page
    .getByLabel("نام کامبو برای تأیید حذف", { exact: true })
    .fill("wrong");
  await page
    .getByRole("button", { name: "بازبینی تغییرات", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "دقیق",
  );
  await page
    .getByLabel("نام کامبو برای تأیید حذف", { exact: true })
    .fill("qa-created");
  await page
    .getByRole("button", { name: "بازبینی تغییرات", exact: true })
    .click();
  await page
    .getByRole("button", { name: "تأیید حذف از درگاه", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "qa-created", exact: true }),
  ).toHaveCount(0);
});

test("model aliases and connection settings mutate only after confirmation", async ({
  page,
  request,
}) => {
  await go(page, "/gateway/models");
  await page
    .getByRole("button", { name: "ویرایش نام مستعار", exact: true })
    .first()
    .click();
  await page.getByLabel("نام مستعار جدید", { exact: true }).fill("new-alias");
  await page
    .getByRole("button", { name: "بازبینی تغییرات", exact: true })
    .click();
  await page
    .getByRole("button", { name: "تأیید و ثبت روی درگاه", exact: true })
    .click();
  await expect(page.locator("main")).toContainText("new-alias");
  await go(page, "/gateway/providers");
  await page
    .getByRole("button", { name: "جزئیات ارائه‌دهنده", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "ویرایش اتصال", exact: true })
    .first()
    .click();
  await page
    .getByLabel("نام اتصال", { exact: true })
    .fill("Renamed connection");
  await page
    .getByRole("button", { name: "بازبینی تغییرات", exact: true })
    .click();
  expect((await state(request)).writes).toHaveLength(1);
  await page
    .getByRole("button", { name: "تأیید و ثبت روی درگاه", exact: true })
    .click();
  await page
    .getByRole("button", { name: "جزئیات ارائه‌دهنده", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("Renamed connection");
  expect((await state(request)).writes[1].body).toEqual({
    name: "Renamed connection",
  });
});

test("stale snapshots and write failures never replay a mutation", async ({
  page,
  request,
}) => {
  await go(page, "/gateway/combos");
  await page
    .getByRole("button", { name: "ویرایش کامبو", exact: true })
    .first()
    .click();
  await page.getByLabel("توضیح", { exact: true }).fill("stale");
  await page
    .getByRole("button", { name: "بازبینی تغییرات", exact: true })
    .click();
  await setMode(request, "stale");
  await page
    .getByRole("button", { name: "تأیید و ثبت روی درگاه", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "تغییر کرده",
  );
  expect((await state(request)).writes).toHaveLength(0);
  await page
    .getByRole("button", { name: "بستن بدون ثبت مجدد", exact: true })
    .click();
  await setMode(request, "normal");
  await page
    .getByRole("button", { name: "ویرایش کامبو", exact: true })
    .first()
    .click();
  await page.getByLabel("توضیح", { exact: true }).fill("failed");
  await page
    .getByRole("button", { name: "بازبینی تغییرات", exact: true })
    .click();
  await setMode(request, "write-fail");
  await page
    .getByRole("button", { name: "تأیید و ثبت روی درگاه", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "پیش از تکرار",
  );
  await expect(
    page.getByRole("button", { name: "تأیید و ثبت روی درگاه", exact: true }),
  ).toBeDisabled();
  expect((await state(request)).writes).toHaveLength(1);
});

test("real pages and editor remain accessible and fit at narrow widths", async ({
  page,
}) => {
  for (const route of [
    "/gateway",
    "/gateway/providers",
    "/gateway/models",
    "/gateway/combos",
    "/analytics",
    "/logs",
    "/settings/connection",
  ]) {
    await go(page, route);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
    }
  }
  await go(page, "/gateway/combos");
  await page
    .getByRole("button", { name: "ویرایش کامبو", exact: true })
    .first()
    .click();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
