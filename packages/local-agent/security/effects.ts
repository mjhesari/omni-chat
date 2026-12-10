import { AgentError } from "@omnidesk/agent-protocol";
import type { Store } from "../storage/sqlite.js";
// Call synchronously after the last await and immediately before recording an
// applying/running effect. Early prerequisite checks alone cannot serialize it.
export function assertEffectsIdle(store: Store) {
  if (
    store.db
      .prepare("SELECT id FROM tasks WHERE status IN ('queued','running')")
      .get() ||
    store.db
      .prepare("SELECT id FROM executions WHERE status='running'")
      .get() ||
    store.db
      .prepare("SELECT proposal FROM change_journal WHERE state='applying'")
      .get()
  )
    throw new AgentError("busy");
}
