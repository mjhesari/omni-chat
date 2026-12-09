import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
function run(executable, args) {
  const r = spawnSync(executable, args, { stdio: "inherit", shell: false });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
run(process.execPath, [
  "node_modules/typescript/bin/tsc",
  "-p",
  "packages/agent-protocol/tsconfig.json",
]);
run(process.execPath, [
  "node_modules/typescript/bin/tsc",
  "-p",
  "packages/omniroute-client/tsconfig.json",
]);
run(process.execPath, [
  "node_modules/typescript/bin/tsc",
  "-p",
  "packages/agent-client/tsconfig.json",
]);
if (process.argv.includes("--protocol-only")) process.exit(0);
run(process.execPath, [
  "node_modules/typescript/bin/tsc",
  "-p",
  "packages/agent-engine/tsconfig.json",
]);
mkdirSync("packages/local-agent/dist", { recursive: true });
if (!["darwin", "linux"].includes(process.platform))
  throw new Error(
    "Read-only runtime currently supports macOS/Linux path primitives only",
  );
run("cc", [
  "-std=c11",
  "-Wall",
  "-Wextra",
  "-Werror",
  "packages/local-agent/native/reader.c",
  "-o",
  "packages/local-agent/dist/reader",
]);
run("cc", [
  "-std=c11",
  "-Wall",
  "-Wextra",
  "-Werror",
  "packages/local-agent/native/writer.c",
  "-o",
  "packages/local-agent/dist/writer",
]);
run("./packages/local-agent/dist/writer", ["--check"]);
// Validate the newly linked helper at build time, before runtime operation deadlines.
run("./packages/local-agent/dist/reader", ["--check"]);
run(process.execPath, [
  "node_modules/typescript/bin/tsc",
  "-p",
  "packages/local-agent/tsconfig.json",
]);
