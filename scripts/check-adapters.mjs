import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module, { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function files(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory()
      ? files(file)
      : /\.[jt]sx?$/.test(file)
        ? [file]
        : [];
  });
}
// A bounded architecture guard, not a security sandbox or a dynamic-flow analyzer.
for (const file of [
  ...files(path.join(root, "features")),
  ...files(path.join(root, "components")),
]) {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  function inspect(node) {
    let specifier;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
      specifier = node.moduleSpecifier;
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText(source) === "require")
    )
      specifier = node.arguments[0];
    if (specifier && ts.isStringLiteralLike(specifier)) {
      const text = specifier.text;
      const target = text.startsWith("@/")
        ? path.resolve(root, text.slice(2))
        : text.startsWith(".")
          ? path.resolve(path.dirname(file), text)
          : "";
      if (target.startsWith(path.join(root, "lib/adapters/mock") + path.sep))
        failures.push(
          `${path.relative(root, file)} imports a mock implementation directly`,
        );
    }
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const name = node.expression.getText(source);
      if (
        [
          "fetch",
          "window.fetch",
          "globalThis.fetch",
          "XMLHttpRequest",
          "WebSocket",
          "EventSource",
          "navigator.sendBeacon",
        ].includes(name)
      )
        failures.push(
          `${path.relative(root, file)} performs direct network I/O (${name})`,
        );
    }
    ts.forEachChild(node, inspect);
  }
  inspect(source);
}
assert.deepEqual(failures, [], failures.join("\n"));
console.log(
  "PASS: UI imports application ports; no direct mock imports or network primitives in features/components",
);

// Load application TS in this isolated check process using the already-installed compiler.
const load = createRequire(path.join(root, "package.json"));
const originalResolve = Module._resolveFilename;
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
const { createWorkspaceAdapters } = load("./lib/adapters/index.ts");
const { prototypeWorkspace } = load("./lib/adapters/prototype.ts");
const { featureCapabilities, endpointEvidence } = load(
  "./lib/integration/omniroute-evidence.ts",
);
let networkCalls = 0;
globalThis.fetch = () => {
  networkCalls++;
  throw new Error("Unexpected network call in Mock mode");
};
assert.throws(
  () => createWorkspaceAdapters("gateway"),
  (error) => error.code === "not_configured" && !error.message.includes("http"),
);
assert.throws(
  () => createWorkspaceAdapters("invalid-mode"),
  (error) => error.code === "not_configured",
);
const adapters = createWorkspaceAdapters("mock");
assert.equal(adapters.mode, "mock");
const signal = new AbortController().signal;
const [
  targets,
  catalog,
  emptyCatalog,
  report,
  unavailable,
  emptyReport,
  failed,
  unknown,
] = await Promise.all([
  adapters.chat.listTargets(signal),
  adapters.catalog.load(signal),
  adapters.catalog.load(signal, { scenario: "empty" }),
  adapters.observability.load(signal),
  adapters.observability.load(signal, { scenario: "unavailable" }),
  adapters.observability.load(signal, { scenario: "empty" }),
  adapters.gateway.checkConnection(
    { baseUrl: "http://127.0.0.1:9", safeDisplayName: "Test" },
    signal,
    { scenario: "failed" },
  ),
  adapters.gateway.checkConnection(
    { baseUrl: "http://127.0.0.1:9", safeDisplayName: "Test" },
    signal,
    { scenario: "unknown" },
  ),
]);
assert.ok(targets.some((target) => target.kind === "combo"));
assert.equal(catalog.models.length, 5);
assert.equal(catalog.combos.length, 4);
assert.deepEqual(emptyCatalog, { providers: [], models: [], combos: [] });
assert.equal(report.source, "mock");
assert.equal(report.records.length, 150);
assert.equal(unavailable.availability, "unavailable");
assert.equal(emptyReport.availability, "available");
assert.equal(emptyReport.records.length, 0);
assert.equal(failed.connectionStatus, "disconnected");
assert.equal(failed.overview, null);
assert.equal(unknown.connectionStatus, "unknown");
assert.equal(unknown.overview, null);
await assert.rejects(adapters.catalog.load(signal, { scenario: "error" }));
await assert.rejects(
  adapters.observability.load(signal, { scenario: "error" }),
);
const controller = new AbortController();
controller.abort();
const aborted = controller.signal;
for (const pending of [
  adapters.chat.listTargets(aborted),
  adapters.catalog.load(aborted),
  adapters.observability.load(aborted),
  adapters.gateway.checkConnection(
    { baseUrl: "", safeDisplayName: "Test" },
    aborted,
  ),
])
  await assert.rejects(pending, { name: "AbortError" });
const request = {
  target: targets[0],
  messages: [],
  parameters: { temperature: 0.7, maxTokens: 2048, systemPrompt: "" },
};
await assert.rejects(
  adapters.chat.streamResponse(request, aborted)[Symbol.asyncIterator]().next(),
  { name: "AbortError" },
);
let text = "";
for await (const chunk of adapters.chat.streamResponse(request, signal, {
  scenario: "empty",
}))
  text += chunk;
assert.equal(text, "");
const prototypes = prototypeWorkspace.listBaseCombos();
prototypes[0].name = "mutated";
assert.notEqual(prototypeWorkspace.listBaseCombos()[0].name, "mutated");
const initial = prototypeWorkspace.seedConversations();
initial[0].draft = "mutated";
assert.notEqual(prototypeWorkspace.seedConversations()[0].draft, "mutated");
const ids = new Set(endpointEvidence.map((endpoint) => endpoint.id));
assert.equal(ids.size, endpointEvidence.length);
assert.ok(
  featureCapabilities.every((feature) =>
    feature.endpointIds.every((id) => ids.has(id)),
  ),
);
assert.equal(networkCalls, 0);
console.log(
  "PASS: explicit mode gate, public contracts, default/demo scenarios, cancellation, unavailable vs empty, prototype isolation and evidence references; no network calls",
);
