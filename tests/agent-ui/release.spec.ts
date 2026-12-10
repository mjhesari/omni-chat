import {
  test,
  expect,
  type BrowserContext,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
const control = "http://127.0.0.1:20241";
const origin = "http://127.0.0.1:3015";
async function approve(request: APIRequestContext) {
  await expect
    .poll(async () => (await request.get(control + "/__test/approve")).status())
    .toBe(200);
}
async function pair(
  context: BrowserContext,
  request: APIRequestContext,
  fresh = true,
) {
  const code = (
    await (
      await request.get(control + (fresh ? "/__test/code" : "/__test/new-code"))
    ).json()
  ).code;
  await context.addCookies([
    { name: "omnidesk-language", value: "en", url: origin },
  ]);
  const page = await context.newPage();
  await page.goto(origin + "/projects");
  const state = await (
    await context.request.get(origin + "/api/agent/v1/session")
  ).json();
  const pairing = context.request.post(
    origin + "/api/agent/v1/pairing/redeem",
    {
      headers: { Origin: origin, "X-OmniDesk-Csrf": state.csrf },
      data: { code },
    },
  );
  await approve(request);
  expect((await pairing).status()).toBe(200);
  await page.reload();
  return page;
}
async function post(page: Page, route: string, data: unknown) {
  const state = await (await page.request.get("/api/agent/v1/session")).json();
  return page.request.post("/api/agent/v1/" + route, {
    headers: { Origin: origin, "X-OmniDesk-Csrf": state.csrf },
    data,
  });
}
async function configure(page: Page, request: APIRequestContext) {
  const connection = await (await page.request.get("/api/connection")).json();
  const adopting = post(page, "gateway/adopt", {
    revision: connection.revision,
  });
  await approve(request);
  expect((await adopting).status()).toBe(200);
  const gateway = await (
    await page.request.get("/api/agent/v1/gateway")
  ).json();
  expect(
    (
      await post(page, "gateway/probe", {
        modelId: "fixture/model",
        revision: gateway.revision,
        consent: true,
      })
    ).status(),
  ).toBe(200);
  await page.reload();
  await expect(page.getByLabel("Agent model", { exact: true })).toBeVisible();
}
async function start(page: Page, prompt: string, proposals = false) {
  const gateway = await (
    await page.request.get("/api/agent/v1/gateway")
  ).json();
  const workspaces = (
    await (await page.request.get("/api/agent/v1/workspaces")).json()
  ).workspaces;
  const response = await post(page, "commands", {
    protocol: "omnidesk.agent/1",
    commandId: crypto.randomUUID(),
    workspaceId: workspaces[0].id,
    body: {
      type: "task.start",
      mode: "read",
      modelId: "fixture/model",
      profileRevision: gateway.revision,
      prompt,
      allowWorkspaceContext: true,
      ...(proposals ? { allowChangeProposals: true } : {}),
    },
  });
  expect(response.status()).toBe(200);
  const receipt = await response.json();
  await page.goto("/agent/" + receipt.taskId);
  return receipt.taskId;
}
test("shared controllers review/reject/apply exact proposals and replay never starts inference", async ({
  browser,
  request,
}) => {
  const a = await browser.newContext({
      baseURL: origin,
      viewport: test.info().project.use.viewport,
      isMobile: test.info().project.use.isMobile,
      hasTouch: test.info().project.use.hasTouch,
    }),
    b = await browser.newContext({
      baseURL: origin,
      viewport: test.info().project.use.viewport,
      isMobile: test.info().project.use.isMobile,
      hasTouch: test.info().project.use.hasTouch,
    });
  try {
    const page = await pair(a, request);
    await configure(page, request);
    const observer = await pair(b, request, false);
    let id = await start(page, "propose-fixture", true);
    await expect(page.locator(".agent-task-card [role=status]")).toHaveText(
      "Answer ready",
    );
    const card = page.locator(".agent-change-card").first();
    await expect(card).toContainText("app/new.ts");
    page.on("dialog", (dialog) => dialog.accept());
    await card
      .getByRole("button", { name: "Reject proposal", exact: true })
      .click();
    await expect(card).toContainText("Rejected");
    expect(
      (await (await request.get(control + "/__test/file-state")).json()).exists,
    ).toBe(false);
    id = await start(page, "propose-fixture again", true);
    await expect(page.locator(".agent-task-card [role=status]")).toHaveText(
      "Answer ready",
    );
    await observer.goto("/agent/" + id);
    observer.on("dialog", (dialog) => dialog.accept());
    await observer
      .getByRole("button", { name: "Take control", exact: true })
      .click();
    const view = observer.locator(".agent-change-card").first();
    await view.locator("summary").click();
    await expect(view.locator(".agent-change-diff")).toContainText(
      "+export const fixture = true;",
    );
    await observer
      .getByRole("button", { name: "Refresh status", exact: true })
      .click();
    await expect(
      view.getByRole("button", { name: "Approve and apply", exact: true }),
    ).toBeEnabled();
    await view
      .getByRole("button", { name: "Approve and apply", exact: true })
      .click();
    await approve(request);
    await expect(view).toContainText("Applied");
    expect(
      (await (await request.get(control + "/__test/file-state")).json())
        .content,
    ).toBe("export const fixture = true;\n");
    const before = (
      await (await request.get(control + "/__test/model-count")).json()
    ).count;
    await observer.reload();
    await expect(observer.locator(".agent-change-card").first()).toContainText(
      "Applied",
    );
    expect(
      (await (await request.get(control + "/__test/model-count")).json()).count,
    ).toBe(before);
    expect(
      await observer.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await a.close();
    await b.close();
  }
});
test("browser cancels a checkpointed read and explicitly continues into a fresh attempt", async ({
  browser,
  request,
}) => {
  const context = await browser.newContext({
    baseURL: origin,
    viewport: test.info().project.use.viewport,
    isMobile: test.info().project.use.isMobile,
    hasTouch: test.info().project.use.hasTouch,
  });
  try {
    const page = await pair(context, request);
    await configure(page, request);
    const id = await start(page, "wait checkpoint");
    page.on("dialog", (dialog) => dialog.accept());
    await expect(page.locator(".agent-timeline")).toContainText(
      "Read checkpoint saved",
    );
    await page
      .getByRole("button", { name: "Cancel task", exact: true })
      .click();
    await expect(page.locator(".agent-task-card [role=status]")).toHaveText(
      "Cancelled",
    );
    const resume = page.getByRole("button", {
      name: "Continue from checkpoint",
      exact: true,
    });
    await expect(resume).toBeEnabled();
    await resume.click();
    await expect(page).not.toHaveURL(new RegExp(id));
    await expect(page.locator(".agent-task-card [role=status]")).toHaveText(
      "Answer ready",
    );
    const count = (
      await (await request.get(control + "/__test/model-count")).json()
    ).count;
    await page.reload();
    await expect(page.locator(".agent-answer-text")).toContainText(
      "Workspace fixture explained",
    );
    expect(
      (await (await request.get(control + "/__test/model-count")).json()).count,
    ).toBe(count);
  } finally {
    await context.close();
  }
});
