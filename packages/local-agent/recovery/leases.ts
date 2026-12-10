import { AgentError, CONTROL_LEASE_MS } from "@omnidesk/agent-protocol";
import type { Store } from "../storage/sqlite.js";
export function assertControlLease(
  store: Store,
  taskId: string,
  actor: string,
  revision?: number,
  now = Date.now(),
) {
  const row = store.db
    .prepare(
      "SELECT owner,control_revision,lease_expires FROM tasks WHERE id=?",
    )
    .get(taskId);
  if (!row || row.owner !== actor) throw new AgentError("forbidden");
  if (
    Number(row.lease_expires) <= now ||
    Number(row.lease_expires) > now + CONTROL_LEASE_MS + 1000 ||
    (revision !== undefined && Number(row.control_revision) !== revision)
  )
    throw new AgentError("conflict");
}
