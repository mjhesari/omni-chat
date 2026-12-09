import { AgentError, exact, record, string } from "@omnidesk/agent-protocol";
import { validatePath } from "../workspace/files.js";
import type { Store } from "../storage/sqlite.js";
export class EditorGuards {
  constructor(
    private store: Store,
    private now = Date.now,
  ) {}
  update(actor: string, input: unknown) {
    const value = record(input);
    exact(value, ["dirty"]);
    if (!Array.isArray(value.dirty) || value.dirty.length > 500)
      throw new AgentError("limit_exceeded");
    const dirty = value.dirty.map((item) => {
      const path = string(item, 1000);
      validatePath(path);
      return path;
    });
    this.store.db
      .prepare(
        "INSERT INTO editor_guards VALUES (?,?,?) ON CONFLICT(actor) DO UPDATE SET seen=excluded.seen,dirty=excluded.dirty",
      )
      .run(actor, this.now(), JSON.stringify(dirty));
    return { ok: true };
  }
  assertClean(path: string) {
    for (const row of this.store.db
      .prepare("SELECT seen,dirty FROM editor_guards")
      .all()) {
      if (
        this.now() - Number(row.seen) > 30000 ||
        this.now() < Number(row.seen)
      )
        throw new AgentError("conflict");
      if ((JSON.parse(String(row.dirty)) as string[]).includes(path))
        throw new AgentError("conflict");
    }
  }
  clear() {
    this.store.db.exec("DELETE FROM editor_guards");
  }
}
