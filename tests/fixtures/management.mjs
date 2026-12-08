import http from "node:http";
let state;
function reset(mode = "normal") {
  state = {
    mode,
    writes: [],
    detailReads: 0,
    requests: [],
    models: [
      {
        fullModel: "vendor/model",
        provider: "vendor",
        name: "Live Model",
        alias: "old",
        available: true,
        contextWindow: 64000,
      },
      {
        fullModel: "vendor/second",
        provider: "vendor",
        name: "Second",
        alias: "second",
        available: true,
      },
    ],
    combos: [
      {
        id: "combo-1",
        name: "live-combo",
        strategy: "priority",
        updatedAt: "revision-1",
        models: [
          { kind: "model", model: "vendor/model", connectionId: "PRIVATE" },
        ],
        config: { futureSetting: "PRESERVE" },
      },
    ],
    connections: Array.from({ length: 104 }, (_, i) => ({
      id: `connection-${i}`,
      provider: i % 2 ? "other" : "vendor",
      name: `Connection ${i}`,
      priority: i + 1,
      isActive: true,
      updatedAt: "revision-1",
      apiKey: "PRIVATE",
      providerSpecificData: { secret: "PRIVATE" },
    })),
  };
}
reset();
http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1:20130");
    const json = (value, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    };
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : undefined;
    if (url.pathname === "/health") {
      res.end("ok");
      return;
    }
    if (url.pathname === "/__test/state") {
      if (req.method === "POST") {
        if (body.reset !== false) reset(body.mode);
        else state.mode = body.mode;
      }
      json(state);
      return;
    }
    const inference = url.pathname.startsWith("/v1/");
    if (
      req.headers.authorization !==
      `Bearer fixture-${inference ? "inference" : "management"}`
    ) {
      json({ error: "PRIVATE unauthorized" }, 401);
      return;
    }
    state.requests.push(req.method + " " + url.pathname + url.search);
    if (inference) {
      json({
        data: [
          ...state.models.map((model) => ({
            id: model.fullModel,
            owned_by: model.provider,
          })),
          ...state.combos.map((combo) => ({
            id: combo.name,
            owned_by: "combo",
          })),
        ],
      });
      return;
    }
    if (state.mode === "denied") {
      json({ error: "PRIVATE management scope" }, 403);
      return;
    }
    if (req.method !== "GET") {
      state.writes.push({ method: req.method, path: url.pathname, body });
      if (state.mode === "write-denied") {
        json({ error: "PRIVATE" }, 403);
        return;
      }
      if (state.mode === "write-fail") {
        json({ error: "PRIVATE" }, 500);
        return;
      }
      if (url.pathname === "/api/combos" && req.method === "POST") {
        const combo = { ...body, id: "created-1", updatedAt: "revision-1" };
        state.combos.push(combo);
        json(combo, 201);
        return;
      }
      if (url.pathname.startsWith("/api/combos/")) {
        const id = url.pathname.split("/").at(-1);
        if (req.method === "DELETE")
          state.combos = state.combos.filter((combo) => combo.id !== id);
        else {
          const row = state.combos.find((combo) => combo.id === id);
          Object.assign(row, body, { updatedAt: "revision-2" });
        }
        json({ success: true });
        return;
      }
      if (url.pathname.startsWith("/api/providers/")) {
        Object.assign(
          state.connections.find(
            (row) => row.id === url.pathname.split("/").at(-1),
          ),
          body,
          { updatedAt: "revision-2" },
        );
        json({ success: true });
        return;
      }
      if (url.pathname === "/api/models") {
        state.models.find((row) => row.fullModel === body.model).alias =
          body.alias;
        json({ success: true });
        return;
      }
    }
    if (url.pathname === "/api/providers") {
      const offset = Number(url.searchParams.get("offset") ?? 0),
        limit = Number(url.searchParams.get("limit") ?? 100);
      json({
        connections: state.connections.slice(offset, offset + limit),
        total: state.connections.length,
      });
      return;
    }
    if (url.pathname === "/api/models") {
      json({ models: state.models });
      return;
    }
    if (url.pathname === "/api/combos") {
      const offset = Number(url.searchParams.get("offset") ?? 0),
        limit = Number(url.searchParams.get("limit") ?? 100);
      json({
        combos: state.combos.slice(offset, offset + limit),
        total: state.combos.length,
      });
      return;
    }
    if (url.pathname.startsWith("/api/combos/")) {
      const row = state.combos.find(
        (combo) => combo.id === url.pathname.split("/").at(-1),
      );
      json(
        state.mode === "stale"
          ? { ...row, updatedAt: "changed-on-server" }
          : row,
        row ? 200 : 404,
      );
      return;
    }
    if (url.pathname.startsWith("/api/providers/")) {
      json({
        connection: state.connections.find(
          (row) => row.id === url.pathname.split("/").at(-1),
        ),
      });
      return;
    }
    if (url.pathname === "/api/usage/analytics") {
      json({
        summary: {
          totalRequests: 120,
          totalTokens: 0,
          avgLatencyMs: 75,
          successRatePct: 90,
        },
        dailyTrend: [{ date: "2026-12-08", requests: 120, totalTokens: 0 }],
        byModel: [{ model: "vendor/model", requests: 120, totalTokens: 0 }],
        byProvider: [{ provider: "vendor", requests: 120, totalTokens: 0 }],
        byAccount: [{ secret: "PRIVATE" }],
      });
      return;
    }
    if (url.pathname === "/api/usage/call-logs") {
      const offset = Number(url.searchParams.get("offset") ?? 0),
        limit = Number(url.searchParams.get("limit") ?? 20);
      json(
        Array.from({ length: 25 }, (_, i) => ({
          id: `log-${i}`,
          timestamp: "2026-12-08T12:00:00Z",
          status: i % 2 ? 500 : 200,
          model: "vendor/model",
          provider: "vendor",
          duration: 0,
          tokens: { in: 0, out: 1 },
          account: "PRIVATE",
          requestBody: { secret: "PRIVATE" },
        }))
          .filter(
            (row) =>
              !url.searchParams.get("status") ||
              (url.searchParams.get("status") === "ok"
                ? row.status === 200
                : row.status === 500),
          )
          .slice(offset, offset + limit),
      );
      return;
    }
    if (url.pathname.startsWith("/api/usage/call-logs/")) {
      state.detailReads++;
      json({
        id: url.pathname.split("/").at(-1),
        requestBody: {
          messages: [
            { role: "user", content: "Harmless prompt fixture-management" },
          ],
          headers: { Authorization: "PRIVATE" },
        },
        responseBody: {
          choices: [{ message: { content: "Recorded answer" } }],
          secret: "PRIVATE",
        },
      });
      return;
    }
    if (url.pathname === "/api/usage/combo-trace/combo-test") {
      json({
        invocationId: "combo-test",
        decisions: [
          { target: "vendor/model", decision: "dispatched", detail: "PRIVATE" },
        ],
      });
      return;
    }
    json({ error: "not recorded" }, 404);
  })
  .listen(20130, "127.0.0.1");
