import { createLocalRuntime } from "../../packages/local-agent/dist/server.js";
import { randomUUID } from "node:crypto";
import { PROTOCOL } from "../../packages/agent-protocol/dist/index.js";
const runtime = await createLocalRuntime({
  stateDir: process.env.FIXTURE_STATE,
  workspace: process.env.FIXTURE_ROOT,
  origin: "http://127.0.0.1:3015",
  confirmPairing: async () => false,
});
// Use the private fixture DB to establish a queued state; no public auth bypass.
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
const db = new DatabaseSync(
  path.join(process.env.FIXTURE_STATE, "runtime.sqlite"),
);
const taskId = randomUUID();
db.prepare(
  "INSERT INTO tasks(id,workspace,owner,status,revision) VALUES (?,?,?,?,?)",
).run(taskId, runtime.workspaceId, randomUUID(), "running", 1);
db.prepare("INSERT INTO events VALUES (?,?,?)").run(
  taskId,
  1,
  JSON.stringify({
    protocol: PROTOCOL,
    taskId,
    workspaceId: runtime.workspaceId,
    seq: 1,
    at: new Date().toISOString(),
    body: { type: "task.status", status: "running" },
  }),
);
db.close();
process.send({ taskId });
