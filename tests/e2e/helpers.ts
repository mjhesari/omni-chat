import {
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import type { WorkspaceSnapshot } from "../../lib/adapters/local-workspace";

export const test = base.extend<{ monitorBrowser: void }>({
  monitorBrowser: [
    async ({ page, baseURL }, use) => {
      const errors: string[] = [];
      const unexpected: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("request", (request) => {
        const url = request.url();
        if (url.startsWith("data:") || url.startsWith("blob:")) return;
        if (
          new URL(url).origin !== new URL(baseURL!).origin ||
          request.method() !== "GET"
        )
          unexpected.push(`${request.method()} ${new URL(url).pathname}`);
      });
      await use();
      expect(errors, "Browser runtime errors").toEqual([]);
      expect(
        unexpected,
        "Mock UI must not call the gateway or external/mutation endpoints",
      ).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function go(page: Page, route: string) {
  const response = await page.goto(route);
  expect(response?.status()).toBe(route === "/qa-missing-route" ? 404 : 200);
  await expect(page.locator("main h1")).toHaveCount(1);
  if (route === "/" || route === "/chat")
    await expect(
      page.getByRole("textbox", { name: "پیام شما", exact: true }),
    ).toBeEnabled();
  else if (route.startsWith("/gateway/") && !route.includes("settings"))
    await expect(page.getByRole("article").first()).toBeVisible();
  else if (route === "/logs" || route === "/analytics")
    await expect(page.locator(".observation-results")).toBeVisible();
  else if (route === "/settings")
    await expect(
      page.getByLabel("مدل یا کامبوی پیش‌فرض", { exact: true }),
    ).toBeEnabled();
  else if (route === "/settings/connection")
    await expect(page.getByLabel("نام اتصال", { exact: true })).toBeVisible();
  else if (route === "/settings/appearance")
    await expect(page.getByLabel("اندازهٔ متن", { exact: true })).toBeVisible();
  else if (route === "/settings/capabilities")
    await expect(page.locator(".settings-capability-list li")).toHaveCount(5);
  else if (route === "/chats")
    await expect(page.locator(".conversation-row").first()).toBeVisible();
  else if (route === "/prompts")
    await expect(page.locator(".prompt-card").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

export async function audit(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).analyze();
  expect
    .soft(
      results.violations.map(({ id, impact, nodes }) => ({
        id,
        impact,
        targets: nodes.map((node) => node.target),
      })),
      label,
    )
    .toEqual([]);
}

export async function trapAndClose(
  page: Page,
  dialog: Locator,
  trigger?: Locator,
) {
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press(key);
      expect(
        await dialog.evaluate((element) =>
          element.contains(document.activeElement),
        ),
        `${key} stays in dialog`,
      ).toBe(true);
    }
  }
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  if (trigger) await expect(trigger).toBeFocused();
}

export async function workspace(page: Page): Promise<WorkspaceSnapshot | null> {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem("omnidesk.workspace.v1") ?? "null"),
  );
}

export async function checkOverflow(page: Page) {
  const dimensions = await page.evaluate(() => {
    const collection = document.querySelector(".collection-page");
    return {
      width: document.documentElement.scrollWidth,
      viewport: innerWidth,
      height: document.documentElement.scrollHeight,
      viewportHeight: innerHeight,
      collectionWidth: collection?.scrollWidth,
      collectionClientWidth: collection?.clientWidth,
    };
  });
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.height).toBeLessThanOrEqual(dimensions.viewportHeight + 1);
  if (dimensions.collectionWidth !== undefined)
    expect(dimensions.collectionWidth).toBeLessThanOrEqual(
      dimensions.collectionClientWidth! + 1,
    );
}
