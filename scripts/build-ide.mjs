import { build } from "esbuild";
import path from "node:path";
await build({
  entryPoints: ["packages/ide-extension/extension.ts"],
  outfile: "packages/ide-extension/dist/extension.cjs",
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  external: ["vscode"],
  sourcemap: false,
  alias: {
    "@omnidesk/agent-client": path.resolve("packages/agent-client/index.ts"),
    "@omnidesk/agent-protocol": path.resolve(
      "packages/agent-protocol/index.ts",
    ),
    "@omnidesk/omniroute-client": path.resolve(
      "packages/omniroute-client/index.ts",
    ),
  },
  // Bundle never loads the runtime, native helper or node:sqlite in the IDE host.
  logLevel: "warning",
});
