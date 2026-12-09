import http from "node:http";
export async function createModelGateway() {
  const requests = [];
  let aborted = 0;
  const server = http.createServer(async (req, res) => {
    if (req.url === "/api/models?withLimits=1") {
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          models: [
            {
              fullModel: "fixture/model",
              provider: "fixture",
              available: true,
            },
            {
              fullModel: "fixture/hidden",
              provider: "fixture",
              available: true,
            },
          ],
        }),
      );
      return;
    }
    if (req.url === "/v1/models") {
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          data: [
            { id: "fixture/model", owned_by: "fixture" },
            { id: "fixture/combo", owned_by: "combo" },
          ],
        }),
      );
      return;
    }
    if (req.url !== "/v1/chat/completions") {
      res.writeHead(404);
      res.end();
      return;
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const input = JSON.parse(Buffer.concat(chunks));
    requests.push(input);
    const probe = input.tools[0]?.function.name === "omnidesk_probe";
    const hadResult = input.messages.some((m) => m.role === "tool");
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.on("close", () => {
      if (!res.writableEnded) aborted++;
    });
    const frame = (delta, finish_reason = null) =>
      `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] })}\r\n\r\n`;
    if (
      input.messages.some(
        (m) => m.role === "user" && m.content.includes("wait"),
      )
    )
      await new Promise((resolve) => setTimeout(resolve, 600));
    let wire = "";
    if (!hadResult) {
      const name = probe
        ? "omnidesk_probe"
        : input.tools.some((t) => t.function.name === "workspace_propose") &&
            input.messages.some(
              (m) => m.role === "user" && m.content.includes("propose-fixture"),
            )
          ? "workspace_propose"
          : input.messages.some((m) => m.content?.includes("unknown-tool"))
            ? "terminal_exec"
            : input.messages.some(
                  (m) =>
                    m.role === "user" && m.content.includes("search-fixture"),
                )
              ? "workspace_search"
              : "workspace_read";
      const args = probe
        ? { nonce: input.tools[0].function.parameters.properties.nonce.enum[0] }
        : name === "workspace_propose"
          ? {
              path: "app/new.ts",
              operation: "create",
              content: "export const fixture = true;\n",
            }
          : name === "workspace_search"
            ? { query: "Workspace fixture" }
            : { path: "app/page.tsx", startLine: 1, endLine: 1 };
      const a = JSON.stringify(args),
        split = Math.floor(a.length / 2);
      wire =
        frame({
          role: "assistant",
          tool_calls: [
            {
              index: 0,
              id: "call-fixture",
              type: "function",
              function: { name, arguments: a.slice(0, split) },
            },
          ],
        }) +
        frame(
          {
            tool_calls: [{ index: 0, function: { arguments: a.slice(split) } }],
          },
          "tool_calls",
        );
    } else {
      const echo = input.messages.some(
        (m) => m.role === "user" && m.content.includes("echo-secret-fixture"),
      );
      const answer = probe
        ? input.messages.at(-1).content
        : echo
          ? "x".repeat(600) +
            "fixture-inference " +
            "y".repeat(600) +
            "fixture-management"
          : "Workspace fixture explained from app/page.tsx:1 — سلام";
      wire =
        frame({ content: answer.slice(0, 15) }) +
        frame({ content: answer.slice(15) }, "stop");
    }
    wire += "data: [DONE]\r\n\r\n";
    const bytes = Buffer.from(wire);
    for (let i = 0; i < bytes.length; i += 7)
      if (!res.destroyed) res.write(bytes.subarray(i, i + 7));
    res.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    baseUrl: "http://127.0.0.1:" + server.address().port,
    requests,
    get aborted() {
      return aborted;
    },
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
}
