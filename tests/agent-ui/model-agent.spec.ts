import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
test("adopt a locally approved profile, verify tools, answer and reload without inference replay", async ({
  page,
  request,
}) => {
  const { code } = await (
    await request.get("http://127.0.0.1:20241/__test/code")
  ).json();
  await page.goto("/projects");
  await page.getByLabel("کد اتصال یک‌بارمصرف", { exact: true }).fill(code);
  await page
    .getByRole("button", { name: "جفت‌سازی مرورگر", exact: true })
    .click();
  await expect
    .poll(async () =>
      (await request.get("http://127.0.0.1:20241/__test/approve")).status(),
    )
    .toBe(200);
  await page
    .getByRole("button", { name: "فعال‌کردن اتصال مشترک Agent", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "منتظر تأیید پروفایل در ترمینال…",
      exact: true,
    }),
  ).toBeVisible();
  await expect
    .poll(
      async () =>
        (
          await (
            await request.get("http://127.0.0.1:20241/__test/pending")
          ).json()
        ).pending,
    )
    .toBe(true);
  const original = await (await page.request.get("/api/connection")).json();
  const racingSave = await page.request.post("/api/connection", {
    headers: { Origin: "http://127.0.0.1:3015" },
    data: {
      revision: original.revision,
      name: "Latest fixture settings",
      baseUrl: original.baseUrl,
      apiKey: "",
      managementKey: "",
      mode: "gateway",
      managementEnabled: false,
    },
  });
  expect(racingSave.status()).toBe(200);
  await expect
    .poll(async () =>
      (await request.get("http://127.0.0.1:20241/__test/approve")).status(),
    )
    .toBe(200);
  await expect(
    page.locator(".agent-model-panel").getByRole("alert"),
  ).toContainText("پروفایل اتصال تغییر کرده");
  await page
    .getByRole("button", { name: "فعال‌کردن اتصال مشترک Agent", exact: true })
    .click();
  await expect
    .poll(async () =>
      (await request.get("http://127.0.0.1:20241/__test/approve")).status(),
    )
    .toBe(200);
  await expect(page.getByLabel("مدل Agent", { exact: true })).toBeVisible();
  expect((await (await page.request.get("/api/connection")).json()).name).toBe(
    "Latest fixture settings",
  );
  const begin = page.getByRole("button", {
    name: "شروع کار فقط‌خواندنی",
    exact: true,
  });
  await expect(begin).toBeDisabled();
  await page.getByText("مدل مستقل در فهرست نیست؟", { exact: true }).click();
  await page
    .getByLabel("شناسهٔ مدل مستقل", { exact: true })
    .fill("fixture/hidden");
  await page
    .getByLabel(
      "آزمون با مصرف سهمیه و اجازهٔ استفاده از همین مدل مستقل با تأیید محلی را می‌پذیرم.",
      { exact: true },
    )
    .check();
  await page
    .getByRole("button", { name: "بررسی و تأیید مدل مستقل", exact: true })
    .click();
  await expect
    .poll(async () =>
      (await request.get("http://127.0.0.1:20241/__test/approve")).status(),
    )
    .toBe(200);
  await expect(page.getByLabel("مدل Agent", { exact: true })).toHaveValue(
    "fixture/hidden",
  );
  await expect(page.locator(".agent-model-capability")).toHaveText(
    "ابزارها تأیید شده",
  );
  await page.getByText("مدل مستقل در فهرست نیست؟", { exact: true }).click();
  await page
    .getByLabel("مدل Agent", { exact: true })
    .selectOption("fixture/combo");
  await expect(
    page.getByText(
      "پشتیبانی همهٔ مسیرهای جایگزین این کامبو اثبات نشده است؛ یک مدل مستقل را در فهرست عمومی OmniRoute فعال کن.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(begin).toBeDisabled();
  await page
    .getByLabel("مدل Agent", { exact: true })
    .selectOption("fixture/model");
  await page
    .getByLabel(
      "آزمون کوچک ابزار با متن ساختگی و مصرف سهمیهٔ مدل را تأیید می‌کنم. فایل پروژه ارسال نمی‌شود.",
      { exact: true },
    )
    .check();
  await page
    .getByRole("button", { name: "آزمون قابلیت ابزار", exact: true })
    .click();
  await expect(page.locator(".agent-model-capability")).toHaveText(
    "ابزارها تأیید شده",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page
    .getByLabel("پرسش دربارهٔ پروژه", { exact: true })
    .fill("Explain this fixture");
  await page
    .getByLabel(
      "اجازه می‌دهم بخش‌های مجاز و محدود فایل‌های این پروژه برای پاسخ به مدل انتخاب‌شده ارسال شوند. هیچ تغییری در فایل‌ها داده نمی‌شود.",
      { exact: true },
    )
    .check();
  await page
    .locator(".agent-model-panel")
    .screenshot({ path: test.info().outputPath("model-ready.png") });
  await begin.click();
  await expect(page).toHaveURL(/\/agent\//);
  await expect(page.locator(".agent-task-card").getByRole("status")).toHaveText(
    "پاسخ آماده است",
  );
  await expect(page.locator(".agent-answer-text")).toContainText(
    "Workspace fixture explained",
  );
  await expect(page.locator(".agent-timeline")).toContainText("workspace_read");
  const before = (
    await (
      await request.get("http://127.0.0.1:20241/__test/model-count")
    ).json()
  ).count;
  await page.reload();
  await expect(page.locator(".agent-answer-text")).toContainText(
    "Workspace fixture explained",
  );
  const after = (
    await (
      await request.get("http://127.0.0.1:20241/__test/model-count")
    ).json()
  ).count;
  expect(after).toBe(before);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .locator(".agent-answer")
    .screenshot({ path: test.info().outputPath("model-answer.png") });
  expect(
    JSON.stringify(await page.evaluate(() => ({ ...localStorage }))),
  ).not.toContain("fixture-inference");
  const connection = await (await page.request.get("/api/connection")).json();
  expect(JSON.stringify(connection)).not.toContain("fixture-inference");
  expect(JSON.stringify(connection)).not.toContain("profilePath");
  const unauth = await request.post("/api/connection", {
    headers: { Origin: "http://127.0.0.1:3015" },
    data: {
      revision: connection.revision,
      name: "Changed",
      baseUrl: connection.baseUrl,
      apiKey: "",
      managementKey: "",
      mode: "gateway",
      managementEnabled: false,
    },
  });
  expect(unauth.status()).toBe(401);
  const saved = page.request.post("/api/connection", {
    headers: { Origin: "http://127.0.0.1:3015" },
    data: {
      revision: connection.revision,
      name: "Changed",
      baseUrl: connection.baseUrl,
      apiKey: "",
      managementKey: "",
      mode: "gateway",
      managementEnabled: false,
    },
  });
  await expect
    .poll(async () =>
      (await request.get("http://127.0.0.1:20241/__test/approve")).status(),
    )
    .toBe(200);
  expect((await saved).status()).toBe(200);
  const fresh = await (await page.request.get("/api/agent/v1/gateway")).json();
  expect(fresh.targets[0].status).toBe("unknown");
  await page
    .context()
    .addCookies([
      { name: "omnidesk-language", value: "en", url: "http://127.0.0.1:3015" },
    ]);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Project answer", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".agent-task-card").getByRole("status")).toHaveText(
    "Answer ready",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
