import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import {
  AgentError,
  PROTOCOL,
  type TaskSnapshot,
  type AgentEvent,
} from "@omnidesk/agent-protocol";
export class Store {
  readonly db: DatabaseSync;
  constructor(filename: string) {
    this.db = new DatabaseSync(filename);
    try {
      const version = this.db.prepare("PRAGMA user_version").get();
      if (Number(version?.user_version) > 1) {
        throw new AgentError("unavailable");
      }
      this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
   CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS grants(client TEXT PRIMARY KEY,access TEXT UNIQUE,refresh TEXT UNIQUE,access_exp INTEGER,refresh_exp INTEGER,last_use INTEGER,revoked INTEGER DEFAULT 0);
   CREATE TABLE IF NOT EXISTS spent(hash TEXT PRIMARY KEY,client TEXT REFERENCES grants(client));
   CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,workspace TEXT,owner TEXT,status TEXT,revision INTEGER,count INTEGER DEFAULT 0);
   CREATE TABLE IF NOT EXISTS events(task TEXT REFERENCES tasks(id),seq INTEGER,data TEXT,PRIMARY KEY(task,seq));
   CREATE TABLE IF NOT EXISTS commands(id TEXT PRIMARY KEY,actor TEXT,digest TEXT,receipt TEXT);
   PRAGMA user_version=1;`);
      for (const row of this.db
        .prepare("SELECT id FROM tasks WHERE status IN ('queued','running')")
        .all())
        this.status(String(row.id), "interrupted");
    } catch (error) {
      this.db.close();
      throw error;
    }
  }
  meta(key: string, initial: string) {
    const old = this.db.prepare("SELECT value FROM meta WHERE key=?").get(key);
    if (old) return String(old.value);
    this.db.prepare("INSERT INTO meta VALUES (?,?)").run(key, initial);
    return initial;
  }
  transaction<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const value = fn();
      this.db.exec("COMMIT");
      return value;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  snapshot(id: string): TaskSnapshot {
    const row = this.db.prepare("SELECT * FROM tasks WHERE id=?").get(id);
    if (!row) throw new AgentError("forbidden");
    const last = this.db
      .prepare("SELECT MAX(seq) AS n FROM events WHERE task=?")
      .get(id);
    return {
      taskId: id,
      workspaceId: String(row.workspace),
      status: String(row.status) as TaskSnapshot["status"],
      revision: Number(row.revision),
      entryCount: Number(row.count),
      latestSeq: Number(last?.n ?? 0),
      mode: "inspect",
    };
  }
  append(id: string, body: AgentEvent["body"]) {
    const task = this.snapshot(id);
    const event: AgentEvent = {
      protocol: PROTOCOL,
      taskId: id,
      workspaceId: task.workspaceId,
      seq: task.latestSeq + 1,
      at: new Date().toISOString(),
      body,
    };
    this.db
      .prepare("INSERT INTO events VALUES (?,?,?)")
      .run(id, event.seq, JSON.stringify(event));
  }
  status(id: string, status: TaskSnapshot["status"]) {
    this.transaction(() => {
      this.db
        .prepare("UPDATE tasks SET status=?,revision=revision+1 WHERE id=?")
        .run(status, id);
      this.append(id, { type: "task.status", status });
    });
  }
  create(workspace: string, owner: string) {
    const id = randomUUID();
    this.db
      .prepare(
        "INSERT INTO tasks(id,workspace,owner,status,revision) VALUES (?,?,?,?,?)",
      )
      .run(id, workspace, owner, "queued", 0);
    this.append(id, { type: "task.status", status: "queued" });
    return id;
  }
  events(id: string, after: number): AgentEvent[] {
    return this.db
      .prepare("SELECT data FROM events WHERE task=? AND seq>? ORDER BY seq")
      .all(id, after)
      .map((row) => JSON.parse(String(row.data)) as AgentEvent);
  }
}
