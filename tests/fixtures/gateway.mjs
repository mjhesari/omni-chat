import http from "node:http";

// Deterministic loopback-only upstream for the real transport's browser tests.
let state = { mode: "normal", calls: [], aborted: 0 };
const text = (content) =>
  `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content } }] })}\n\n`;
http
  .createServer(async (request, response) => {
    if (request.url === "/health") {
      response.end("ok");
      return;
    }
    if (request.url === "/__test/state") {
      if (request.method === "POST") {
        let body = "";
        for await (const chunk of request) body += chunk;
        state = {
          mode: JSON.parse(body).mode ?? "normal",
          calls: [],
          aborted: 0,
        };
      }
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify(state));
      return;
    }
    if (request.headers.authorization !== "Bearer fixture-only") {
      response.writeHead(401);
      response.end("private authentication failure");
      return;
    }
    if (request.url === "/v1/models") {
      if (state.mode === "models-denied") {
        response.writeHead(403);
        response.end("private account detail");
        return;
      }
      response.setHeader("Content-Type", "application/json");
      response.end(
        JSON.stringify({
          data: [
            {
              id: "exact-combo",
              owned_by: "combo",
              account_secret: "not-for-browser",
            },
          ],
        }),
      );
      return;
    }
    if (request.url !== "/v1/chat/completions") {
      response.writeHead(404);
      response.end();
      return;
    }
    let raw = "";
    for await (const chunk of request) raw += chunk;
    state.calls.push(JSON.parse(raw));
    const mode = state.mode;
    if (mode === "rate-limit") {
      response.writeHead(429);
      response.end("private quota detail");
      return;
    }
    if (mode === "bad-mime") {
      response.setHeader("Content-Type", "application/json");
      response.end('{"private":"wrong format"}');
      return;
    }
    response.setHeader("Content-Type", "text/event-stream");
    response.flushHeaders();
    if (mode === "empty") {
      response.end("data: [DONE]\n\n");
      return;
    }
    let index = 0;
    const fragments = ["سلام ", "از درگاه ", "آزمایشی 🌍"];
    let finished = false;
    const timer = setInterval(
      () => {
        if (mode === "slow") {
          response.write(text(`بخش ${++index} `));
          return;
        }
        if (index < fragments.length) {
          response.write(text(fragments[index++]));
          return;
        }
        finished = true;
        clearInterval(timer);
        if (mode === "mid-error")
          response.end(
            'data: {"error":{"message":"private upstream secret"}}\n\n',
          );
        else if (mode === "truncated") response.end();
        else response.end("data: [DONE]\n\n");
      },
      mode === "slow" ? 150 : 40,
    );
    response.on("close", () => {
      clearInterval(timer);
      if (!finished) state.aborted++;
    });
  })
  .listen(20129, "127.0.0.1");
