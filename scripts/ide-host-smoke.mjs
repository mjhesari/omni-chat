// Run only in the approved final verification gate, after build:agent/package:ide.
// Uses an existing Cursor bundle and installs exclusively in a fresh temp profile.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { build } from "esbuild";
import { createLocalRuntime } from "../packages/local-agent/dist/server.js";
import {
  nativeRequest,
  nativeJson,
  decodeTokens,
} from "../packages/agent-client/dist/index.js";
import { PROTOCOL } from "../packages/agent-protocol/dist/index.js";

const repository = process.cwd();
const application =
  process.env.OMNIDESK_TEST_EDITOR_APP ?? "/Applications/Cursor.app";
const binary = path.join(application, "Contents/MacOS/Cursor");
const cli = path.join(application, "Contents/Resources/app/out/cli.js");
const packageRoot = path.join(repository, "packages/ide-extension");
const manifest = JSON.parse(
  fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"),
);
const archive = path.join(
  packageRoot,
  "dist",
  `${manifest.name}-${manifest.version}.vsix`,
);
for (const file of [binary, cli, archive]) {
  if (!fs.statSync(file).isFile())
    throw new Error("ide_smoke_prerequisite_missing");
}
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-ide-smoke-"));
fs.chmodSync(temporary, 0o700);
const userData = path.join(temporary, "user-data");
const extensions = path.join(temporary, "extensions");
const workspace = path.join(temporary, "workspace");
const state = path.join(temporary, "agent-state");
const companion = path.join(temporary, "companion");
const report = path.join(temporary, "report.json");
const handoff = path.join(temporary, "handoff.json");
for (const dir of [userData, extensions, workspace, companion])
  fs.mkdirSync(dir, { mode: 0o700 });
fs.mkdirSync(path.join(userData, "User"));
fs.writeFileSync(
  path.join(userData, "User", "settings.json"),
  JSON.stringify({
    "telemetry.telemetryLevel": "off",
    "update.mode": "none",
    "extensions.autoUpdate": false,
    "extensions.autoCheckUpdates": false,
    "security.workspace.trust.enabled": false,
    "workbench.startupEditor": "none",
    "window.restoreWindows": "none",
    "files.hotExit": "off",
  }),
);
fs.writeFileSync(
  path.join(workspace, "fixture.ts"),
  "export const fixture = true;\n",
);
fs.copyFileSync(
  path.join(repository, "tests/ide-host/fixture-extension.cjs"),
  path.join(companion, "extension.cjs"),
);
fs.copyFileSync(
  path.join(repository, "tests/ide-host/index.cjs"),
  path.join(companion, "index.cjs"),
);
fs.writeFileSync(
  path.join(companion, "package.json"),
  JSON.stringify({
    name: "smoke-fixture",
    publisher: "omnidesk",
    version: "0.0.0",
    private: true,
    engines: { vscode: "^1.95.0" },
    main: "./extension.cjs",
    activationEvents: [],
  }),
);
const cleanEnvironment = {
  PATH: process.env.PATH ?? "/usr/local/bin:/usr/bin:/bin",
  LANG: process.env.LANG ?? "en_US.UTF-8",
  ...(process.env.TMPDIR ? { TMPDIR: process.env.TMPDIR } : {}),
  ...(process.env.DISPLAY ? { DISPLAY: process.env.DISPLAY } : {}),
  ...(process.env.__CF_USER_TEXT_ENCODING
    ? { __CF_USER_TEXT_ENCODING: process.env.__CF_USER_TEXT_ENCODING }
    : {}),
  OMNIDESK_AGENT_HOME: state,
  OMNIDESK_IDE_HANDOFF: handoff,
};
const children = new Set();
const killTimers = new Map();
function stop(child) {
  if (!child.pid) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {}
  try {
    child.kill("SIGTERM");
  } catch {}
  if (!killTimers.has(child)) {
    const timer = setTimeout(() => {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
      try {
        child.kill("SIGKILL");
      } catch {}
    }, 1000);
    killTimers.set(child, timer);
  }
}
function run(args, { electronNode = false, timeout = 45000 } = {}) {
  return new Promise((resolve, reject) => {
    let output = "",
      timedOut = false;
    const child = spawn(binary, args, {
      env: {
        ...cleanEnvironment,
        ...(electronNode ? { ELECTRON_RUN_AS_NODE: "1" } : {}),
      },
      detached: true,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    children.add(child);
    const timer = setTimeout(() => {
      timedOut = true;
      stop(child);
    }, timeout);
    const append = (chunk) => {
      output = (output + chunk.toString("utf8")).slice(-32768);
    };
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    child.on("error", () => {
      timedOut = true;
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      children.delete(child);
      clearTimeout(killTimers.get(child));
      killTimers.delete(child);
      if (timedOut || code !== 0)
        reject(
          Object.assign(new Error("ide_smoke_process_failed"), {
            stageCode: code,
            timedOut,
          }),
        );
      else resolve(output);
    });
  });
}
let runtime;
let phase = "prepare";
let result;
let success;
try {
  await build({
    entryPoints: [path.join(repository, "tests/ide-host/client.ts")],
    outfile: path.join(companion, "client.cjs"),
    bundle: true,
    platform: "node",
    target: "node20",
    format: "cjs",
    external: ["vscode"],
    logLevel: "silent",
    alias: {
      "@omnidesk/agent-client": path.join(
        repository,
        "packages/agent-client/index.ts",
      ),
      "@omnidesk/agent-protocol": path.join(
        repository,
        "packages/agent-protocol/index.ts",
      ),
      "@omnidesk/omniroute-client": path.join(
        repository,
        "packages/omniroute-client/index.ts",
      ),
    },
  });
  runtime = await createLocalRuntime({
    workspace,
    stateDir: state,
    origin: "http://127.0.0.1:3015",
    confirmPairing: async () => true,
  });
  const destination = {
    url: runtime.url,
    runtimeId: runtime.runtimeId,
    transportKey: runtime.transportKey,
  };
  const pair = async () =>
    decodeTokens(
      await nativeJson(
        await nativeRequest(destination, "/v1/pairing/redeem", {
          code: runtime.issuePairing(),
          origin: "http://127.0.0.1:3015",
        }),
      ),
    );
  const webTokens = await pair(),
    ideTokens = await pair();
  const receipt = await nativeJson(
    await nativeRequest(
      destination,
      "/v1/commands",
      {
        protocol: PROTOCOL,
        commandId: randomUUID(),
        workspaceId: runtime.workspaceId,
        body: { type: "task.start", mode: "inspect" },
      },
      webTokens.accessToken,
    ),
  );
  for (let index = 0; index < 100; index++) {
    const task = await nativeJson(
      await nativeRequest(
        destination,
        "/v1/tasks/" + receipt.taskId,
        undefined,
        webTokens.accessToken,
      ),
    );
    if (task.status === "completed") break;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  fs.writeFileSync(
    handoff,
    JSON.stringify({
      runtimeId: runtime.runtimeId,
      workspaceId: runtime.workspaceId,
      root: fs.realpathSync(workspace),
      tokens: ideTokens,
      sharedTaskId: receipt.taskId,
      report,
    }),
    { mode: 0o600 },
  );
  const common = [
    "--user-data-dir",
    userData,
    "--extensions-dir",
    extensions,
    "--disable-telemetry",
  ];
  phase = "vsix-install";
  await run([cli, ...common, "--install-extension", archive, "--force"], {
    electronNode: true,
  });
  phase = "vsix-list";
  const list = await run(
    [cli, ...common, "--list-extensions", "--show-versions"],
    { electronNode: true },
  );
  if (!list.includes(`omnidesk.${manifest.name}@${manifest.version}`))
    throw new Error("installed_extension_missing");
  const installed = fs
    .readdirSync(extensions)
    .map((name) => path.join(extensions, name))
    .find((directory) => {
      try {
        const value = JSON.parse(
          fs.readFileSync(path.join(directory, "package.json"), "utf8"),
        );
        return value.name === manifest.name && value.publisher === "omnidesk";
      } catch {
        return false;
      }
    });
  if (!installed) throw new Error("installed_extension_path_missing");
  phase = "extension-host";
  await run(
    [
      ...common,
      "--new-window",
      "--disable-extensions",
      "--disable-workspace-trust",
      "--skip-welcome",
      "--skip-release-notes",
      "--disable-gpu",
      `--extensionDevelopmentPath=${installed}`,
      `--extensionDevelopmentPath=${companion}`,
      `--extensionTestsPath=${path.join(companion, "index.cjs")}`,
      workspace,
    ],
    { timeout: 90000 },
  );
  result = JSON.parse(fs.readFileSync(report, "utf8"));
  if (!result.ok) throw new Error("host_report_failed");
  const original = await nativeJson(
    await nativeRequest(
      destination,
      "/v1/tasks/" + receipt.taskId,
      undefined,
      webTokens.accessToken,
    ),
  );
  if (original.canControl !== false || original.status !== "completed")
    throw new Error("cross_client_state_mismatch");
  const editorPackage = JSON.parse(
    fs.readFileSync(
      path.join(application, "Contents/Resources/app/package.json"),
      "utf8",
    ),
  );
  success = {
    ...result,
    editorPackageVersion: editorPackage.version,
    vsixInstalledInDisposableProfile: true,
  };
} catch (error) {
  if (fs.existsSync(report)) {
    try {
      result = JSON.parse(fs.readFileSync(report, "utf8"));
    } catch {}
  }
  console.error(
    JSON.stringify({
      ok: false,
      phase,
      failure: error.message,
      timedOut: error.timedOut === true,
      stageCode: error.stageCode ?? null,
      ...(result ? { host: result } : {}),
    }),
  );
  process.exitCode = 1;
} finally {
  for (const child of children) stop(child);
  await runtime?.close();
  fs.rmSync(temporary, { recursive: true, force: true });
}

if (success)
  console.log(
    JSON.stringify({
      ...success,
      profileRemovedAfterRun: !fs.existsSync(temporary),
    }),
  );
