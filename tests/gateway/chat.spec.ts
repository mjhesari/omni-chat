import {
  test,
  expect,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

const runtimeErrors = new WeakMap<Page, string[]>();
test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page) ?? []).toEqual([]);
});

async function setMode(request: APIRequestContext, mode: string) {
  await request.post("http://127.0.0.1:20129/__test/state", { data: { mode } });
}
async function state(request: APIRequestContext) {
  return (await request.get("http://127.0.0.1:20129/__test/state")).json();
}
async function send(page: Page, message = "متن تست") {
  await page
    .getByRole("textbox", { name: "پیام شما", exact: true })
    .fill(message);
  await page.getByRole("button", { name: "ارسال پیام", exact: true }).click();
}
test.beforeEach(async ({ page, request }) => {
  await setMode(request, "normal");
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/chat");
  await expect(
    page.getByRole("button", { name: /انتخاب مدل یا کامبو؛ exact-combo/ }),
  ).toBeEnabled();
  await expect(
    page.getByRole("textbox", { name: "پیام شما", exact: true }),
  ).toBeEnabled();
  expect(errors).toEqual([]);
});

test("real transport, exact target, parameters, persistence and accessible mobile layout", async ({
  page,
  request,
}) => {
  const browserCalls: string[] = [];
  page.on("request", (r) => browserCalls.push(r.url() + (r.postData() ?? "")));
  await expect(page.locator(".prototype-badge")).toHaveText(
    "چت واقعی · OmniRoute",
  );
  await expect(page.locator(".conversation-row")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "افزودن پیوست نمایشی" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "جزئیات و تنظیمات گفتگو" }).click();
  await expect(page.getByLabel("آزمایش حالت پاسخ بعدی")).toHaveCount(0);
  await page.getByLabel("Temperature", { exact: true }).fill("0.3");
  await page.getByLabel("سقف توکن", { exact: true }).fill("64");
  await page.getByLabel("پرامپت سیستمی", { exact: true }).fill("system test");
  await page
    .getByRole("button", { name: "ذخیرهٔ تنظیمات", exact: true })
    .click();
  await send(page);
  const assistant = page.locator(".assistant-message");
  await expect(assistant).toContainText("سلام از درگاه آزمایشی 🌍");
  await expect(
    page.getByRole("button", { name: "توقف پاسخ", exact: true }),
  ).toHaveCount(0);
  const upstream = await state(request);
  expect(upstream.calls).toEqual([
    {
      model: "exact-combo",
      messages: [
        { role: "system", content: "system test" },
        { role: "user", content: "متن تست" },
      ],
      temperature: 0.3,
      max_tokens: 64,
      stream: true,
    },
  ]);
  await expect
    .poll(async () =>
      page.evaluate(() =>
        localStorage.getItem("omnidesk.gateway-workspace.v1"),
      ),
    )
    .not.toBeNull();
  expect(
    await page.evaluate(() => localStorage.getItem("omnidesk.workspace.v1")),
  ).toBeNull();
  expect(browserCalls.join(" ")).not.toContain("fixture-only");
  expect(browserCalls.join(" ")).not.toContain("20129");
  expect(browserCalls.join(" ")).not.toContain("not-for-browser");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.reload();
  await expect(assistant).toContainText("سلام از درگاه آزمایشی 🌍");
  expect((await state(request)).calls).toHaveLength(1);
});

test("stop reaches upstream; partial output survives and no request is replayed", async ({
  page,
  request,
}) => {
  await setMode(request, "slow");
  await send(page);
  await expect(page.locator(".assistant-message")).toContainText("بخش 1");
  await page.getByRole("button", { name: "توقف پاسخ", exact: true }).click();
  await expect(page.locator(".assistant-message")).toContainText("متوقف شد");
  await expect.poll(async () => (await state(request)).aborted).toBe(1);
  expect((await state(request)).calls).toHaveLength(1);
  await page.reload();
  await expect(page.locator(".assistant-message")).toContainText("متوقف شد");
  expect((await state(request)).calls).toHaveLength(1);
});

for (const mode of ["rate-limit", "mid-error", "truncated", "bad-mime"]) {
  test(`${mode} is a safe visible error and retries only on explicit click`, async ({
    page,
    request,
  }) => {
    await setMode(request, mode);
    await send(page);
    await expect(page.locator(".message-error")).toBeVisible();
    await expect(page.locator(".message-error")).not.toContainText(
      /private|secret|quota detail/,
    );
    expect((await state(request)).calls).toHaveLength(1);
    await setMode(request, "normal");
    await page
      .getByRole("button", { name: "تلاش دوباره", exact: true })
      .click();
    await expect(page.locator(".assistant-message")).toContainText(
      "سلام از درگاه آزمایشی 🌍",
    );
    await expect(page.locator(".message-error")).toHaveCount(0);
    expect((await state(request)).calls).toHaveLength(1);
  });
}

test("permission failures keep model list unavailable and recover without Mock fallback", async ({
  page,
  request,
}) => {
  await setMode(request, "models-denied");
  await page.reload();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "دسترسی لازم",
  );
  await page
    .getByRole("textbox", { name: "پیام شما", exact: true })
    .fill("pending");
  await expect(
    page.getByRole("button", { name: "ارسال پیام", exact: true }),
  ).toBeDisabled();
  await expect(page.locator(".model-trigger")).not.toContainText("Demo");
  await setMode(request, "normal");
  await page.getByRole("button", { name: "تلاش دوباره", exact: true }).click();
  await page.locator(".model-trigger").click();
  await page.getByRole("option", { name: /exact-combo/ }).click();
  await expect(
    page.getByRole("button", { name: "ارسال پیام", exact: true }),
  ).toBeEnabled();
  expect((await state(request)).calls).toHaveLength(0);
});

test("empty stream is explicit and cross-origin mutation is rejected", async ({
  page,
  request,
}) => {
  const denied = await request.post("/api/chat", {
    headers: { Origin: "https://elsewhere.invalid" },
    data: {},
  });
  expect(denied.status()).toBe(403);
  await setMode(request, "empty");
  await send(page);
  await expect(page.locator(".empty-response")).toContainText(
    "درگاه متن پاسخی برنگرداند",
  );
  expect((await state(request)).calls).toHaveLength(1);
});

test("Mock catalog actions cannot select or invoke a real chat target", async ({
  page,
  request,
}) => {
  for (const route of ["/gateway/models", "/gateway/combos"]) {
    await page.goto(route);
    const actions = page.getByRole("button", {
      name: "نمونه؛ چت غیرفعال",
      exact: true,
    });
    await expect(actions.first()).toBeVisible();
    for (const action of await actions.all())
      await expect(action).toBeDisabled();
  }
  await page.goto("/chat");
  await expect(page.locator(".model-trigger")).toContainText("exact-combo");
  expect((await state(request)).calls).toHaveLength(0);
});
