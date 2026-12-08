process.env.OMNIDESK_IGNORE_SAVED_CONNECTION = "1";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module, { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// Same isolated TS loader as the adapter checks; server-only is a build marker.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = createRequire(path.join(root, "package.json"));
const originalResolve = Module._resolveFilename;
const originalLoad = Module._load;
Module._load = function (request, ...rest) {
  return request === "server-only"
    ? {}
    : originalLoad.call(this, request, ...rest);
};
Module._resolveFilename = function (request, parent, ...rest) {
  return originalResolve.call(
    this,
    request.startsWith("@/") ? path.join(root, request.slice(2)) : request,
    parent,
    ...rest,
  );
};
Module._extensions[".ts"] = (module, file) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    file,
  );

const { openAIText, normalizeTargets } = load(
  "./lib/integration/chat-protocol.ts",
);
const { chatBody, authorizeLocal, readJsonBounded } = load(
  "./lib/server/omniroute.ts",
);
const { POST } = load("./app/api/chat/route.ts");
const { GET } = load("./app/api/chat/models/route.ts");
const { createChatAdapter } = load("./lib/adapters/index.ts");
const encoder = new TextEncoder();
const frame = (value) => `data: ${JSON.stringify(value)}\r\n\r\n`;
const content = (text) => ({
  choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
});
const complete =
  frame({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] }) +
  "data: [DONE]\r\n\r\n";
function bytes(text) {
  const input = encoder.encode(text);
  let index = 0;
  return new ReadableStream({
    pull(controller) {
      if (index === input.length) controller.close();
      else controller.enqueue(input.slice(index, ++index));
    },
  });
}
async function collect(iterator) {
  let result = "";
  for await (const text of iterator) result += text;
  return result;
}
await assert.equal(
  await collect(
    openAIText(
      bytes(
        ": keepalive\r\n\r\n" +
          frame({ choices: [{ delta: { role: "assistant" } }] }) +
          frame(content("سلام 🌍")) +
          frame({ choices: [], usage: { total_tokens: 0 } }) +
          complete,
      ),
    ),
  ),
  "سلام 🌍",
);
assert.equal(
  await collect(
    openAIText(bytes('data: {\rdata: "choices": []}\r\rdata: [DONE]\r\r')),
  ),
  "",
);
for (const text of [
  frame(content("partial")),
  "data: {oops}\n\n",
  frame({ error: { message: "private upstream content" } }),
  frame({ choices: [{ delta: { tool_calls: [] } }] }),
  "data: [DONE]",
]) {
  await assert.rejects(
    collect(openAIText(bytes(text))),
    (error) =>
      ["invalid_response", "unavailable", "unsupported"].includes(error.code) &&
      !error.message.includes("private"),
  );
}
let cancelled = false;
const cancelling = openAIText(
  new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(frame(content("one"))));
    },
    cancel() {
      cancelled = true;
    },
  }),
);
await cancelling.next();
await cancelling.return();
assert.equal(cancelled, true);
console.log(
  "PASS: split UTF-8/CRLF, CR-only/multiline frames, keepalives, usage, DONE, truncation, structured errors, unsupported tools and reader cancellation",
);

const targets = normalizeTargets({
  data: [
    { id: "exact/id", owned_by: "vendor", accountSecret: "hidden" },
    { id: "combo-name", owned_by: "combo" },
    { id: "audio", modalities: { output: ["audio"] } },
  ],
});
assert.deepEqual(
  targets.map((t) => [t.id, t.kind]),
  [
    ["exact/id", "model"],
    ["combo-name", "combo"],
  ],
);
assert.ok(!JSON.stringify(targets).includes("hidden"));
assert.throws(() => normalizeTargets({ data: [{ id: 123 }] }), {
  code: "invalid_response",
});
const input = {
  model: "exact/id",
  messages: [
    { role: "user", content: "test", attachments: ["private"], id: "local-id" },
  ],
  parameters: { temperature: 0.7, maxTokens: 64, systemPrompt: "system" },
  demo: { scenario: "error" },
  key: "never forward",
};
const mapped = chatBody(input);
assert.deepEqual(Object.keys(mapped).sort(), [
  "max_tokens",
  "messages",
  "model",
  "stream",
  "temperature",
]);
assert.deepEqual(mapped.messages, [
  { role: "system", content: "system" },
  { role: "user", content: "test" },
]);
for (const bad of [
  { ...input, messages: [{ role: "tool", content: "x" }] },
  { ...input, messages: [{ role: "assistant", content: "x" }] },
  { ...input, parameters: { ...input.parameters, maxTokens: 99999 } },
  { ...input, messages: Array(201).fill(input.messages[0]) },
])
  assert.throws(() => chatBody(bad), { code: "invalid_request" });
process.env.OMNIDESK_CHAT_MODE = "gateway";
process.env.OMNIROUTE_BASE_URL = "http://127.0.0.1:20129";
process.env.OMNIROUTE_API_KEY = "synthetic-test-key";
process.env.OMNIDESK_APP_ORIGIN = "http://127.0.0.1:3012";
const origin = process.env.OMNIDESK_APP_ORIGIN;
assert.doesNotThrow(() =>
  authorizeLocal(
    new Request("http://localhost:3012/api/chat/models", {
      headers: { Host: "127.0.0.1:3012" },
    }),
  ),
);
await assert.rejects(
  readJsonBounded(bytes(JSON.stringify({ text: "x".repeat(100) })), 32),
  { code: "invalid_request" },
);
const bodyAbort = new AbortController();
let bodyCancelled = false;
const pendingBody = readJsonBounded(
  new ReadableStream({
    cancel() {
      bodyCancelled = true;
    },
  }),
  100,
  bodyAbort.signal,
);
bodyAbort.abort(new DOMException("Stopped", "AbortError"));
await assert.rejects(pendingBody, { name: "AbortError" });
assert.equal(bodyCancelled, true);
function request(value = input, headers = {}, signal) {
  return new Request(origin + "/api/chat", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json", ...headers },
    body: JSON.stringify(value),
    signal,
  });
}
for (const req of [
  request(input, { Origin: "https://elsewhere.invalid" }),
  request(input, { "Sec-Fetch-Site": "cross-site" }),
  new Request("http://remote.invalid/api/chat"),
  request(input, { Origin: "" }),
])
  assert.throws(() => authorizeLocal(req), { code: "forbidden" });
let calls = [];
globalThis.fetch = async (url, options) => {
  calls.push({ url, options });
  if (String(url).endsWith("/v1/models"))
    return Response.json({ data: [{ id: "exact/id" }] });
  return new Response(bytes(frame(content("سلام")) + complete), {
    headers: { "Content-Type": "text/event-stream" },
  });
};
const response = await POST(request());
assert.equal(response.status, 200);
const result = await response.text();
assert.ok(result.includes("سلام") && result.includes('"done"'));
assert.ok(!result.includes("synthetic-test-key"));
assert.equal(calls.length, 2);
assert.equal(calls[1].options.redirect, "error");
assert.deepEqual(JSON.parse(calls[1].options.body), mapped);
assert.equal(
  calls[1].options.headers.Authorization,
  "Bearer synthetic-test-key",
);
calls = [];
const denied = await POST(request({ ...input, model: "not-listed" }));
assert.equal(denied.status, 502);
assert.equal(calls.length, 1);
assert.equal(
  (await POST(request(input, { Origin: "https://other.invalid" }))).status,
  403,
);
assert.equal(calls.length, 1);
for (const status of [401, 403, 429, 500]) {
  globalThis.fetch = async () =>
    new Response("PRIVATE UPSTREAM BODY", { status });
  const error = await GET(new Request(origin + "/api/chat/models"));
  assert.equal(error.status, status === 500 ? 502 : status);
  assert.ok(!(await error.text()).includes("PRIVATE"));
}
globalThis.fetch = async (url) =>
  String(url).endsWith("models")
    ? Response.json({ data: [{ id: "exact/id" }] })
    : new Response("not SSE", {
        headers: { "Content-Type": "application/json" },
      });
assert.equal((await POST(request())).status, 502);
let upstreamSignal;
globalThis.fetch = async (url, options) => {
  if (String(url).endsWith("models"))
    return Response.json({ data: [{ id: "exact/id" }] });
  upstreamSignal = options.signal;
  return new Response(
    new ReadableStream({
      start(c) {
        c.enqueue(encoder.encode(frame(content("partial"))));
      },
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );
};
const stopped = await POST(request());
const reader = stopped.body.getReader();
await reader.read();
await reader.cancel();
assert.equal(upstreamSignal.aborted, true);
console.log(
  "PASS: exact IDs/combo mapping, wire allowlist, server validation, local origin guard, upstream status/MIME checks, safe errors and browser-to-upstream abort",
);

let browserBody;
globalThis.fetch = async (url, options) => {
  assert.equal(url, "/api/chat");
  browserBody = options.body;
  assert.equal(options.headers.Authorization, undefined);
  return new Response(
    bytes(frame({ type: "text", text: "real" }) + frame({ type: "done" })),
    { headers: { "Content-Type": "text/event-stream" } },
  );
};
const chat = createChatAdapter("gateway");
assert.equal(
  await collect(
    chat.streamResponse(
      {
        target: targets[0],
        messages: [
          { role: "user", content: "test", attachments: ["private"] },
          { role: "assistant", content: "failed", status: "error" },
        ],
        parameters: input.parameters,
      },
      new AbortController().signal,
      { scenario: "error" },
    ),
  ),
  "real",
);
assert.ok(
  !browserBody.includes("private") &&
    !browserBody.includes("failed") &&
    !browserBody.includes("scenario"),
);
console.log(
  "PASS: same-origin client transport strips local/demo/attachment fields, excludes failed assistant history and has no credential or Mock fallback",
);
