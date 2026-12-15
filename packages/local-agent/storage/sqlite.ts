import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import {
  AgentError,
  PROTOCOL,
  CONTROL_LEASE_MS,
  type TaskSnapshot,
  type AgentEvent,
  type InspectionSummary,
} from "@omnidesk/agent-protocol";
export class Store {
  readonly db: DatabaseSync;
  constructor(filename: string) {
    this.db = new DatabaseSync(filename);
    try {
      const version = this.db.prepare("PRAGMA user_version").get();
      if (Number(version?.user_version) > 6) {
        throw new AgentError("unavailable");
      }
      this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
   CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS grants(client TEXT PRIMARY KEY,access TEXT UNIQUE,refresh TEXT UNIQUE,access_exp INTEGER,refresh_exp INTEGER,last_use INTEGER,revoked INTEGER DEFAULT 0);
   CREATE TABLE IF NOT EXISTS spent(hash TEXT PRIMARY KEY,client TEXT REFERENCES grants(client));
   CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,workspace TEXT,owner TEXT,status TEXT,revision INTEGER,count INTEGER DEFAULT 0);
   CREATE TABLE IF NOT EXISTS events(task TEXT REFERENCES tasks(id),seq INTEGER,data TEXT,PRIMARY KEY(task,seq));
   CREATE TABLE IF NOT EXISTS commands(id TEXT PRIMARY KEY,actor TEXT,digest TEXT,receipt TEXT);
   `);
      if (Number(version?.user_version) < 2)
        this.db.exec(`BEGIN IMMEDIATE;
        ALTER TABLE tasks ADD COLUMN mode TEXT NOT NULL DEFAULT 'inspect';
        ALTER TABLE tasks ADD COLUMN details TEXT NOT NULL DEFAULT '{}';
        PRAGMA user_version=2; COMMIT;`);
      if (Number(version?.user_version) < 3)
        this.db.exec(`BEGIN IMMEDIATE;
        ALTER TABLE tasks ADD COLUMN control_revision INTEGER NOT NULL DEFAULT 0;
        PRAGMA user_version=3; COMMIT;`);
      if (Number(version?.user_version) < 4)
        this.db.exec(`BEGIN IMMEDIATE;
        CREATE TABLE proposals(id TEXT PRIMARY KEY,task TEXT REFERENCES tasks(id),digest TEXT UNIQUE,data TEXT NOT NULL,status TEXT NOT NULL);
        CREATE TABLE change_journal(proposal TEXT PRIMARY KEY REFERENCES proposals(id),state TEXT NOT NULL,receipt TEXT);
        CREATE TABLE editor_guards(actor TEXT PRIMARY KEY,seen INTEGER NOT NULL,dirty TEXT NOT NULL);
        PRAGMA user_version=4; COMMIT;`);
      if (Number(version?.user_version) < 5)
        this.db.exec(`BEGIN IMMEDIATE;
        CREATE TABLE executions(id TEXT PRIMARY KEY,task TEXT REFERENCES tasks(id),digest TEXT UNIQUE,data TEXT NOT NULL,snapshot TEXT NOT NULL,status TEXT NOT NULL,container TEXT);
        PRAGMA user_version=5; COMMIT;`);
      if (Number(version?.user_version) < 6)
        this.db.exec(`BEGIN IMMEDIATE;
        ALTER TABLE tasks ADD COLUMN lease_expires INTEGER NOT NULL DEFAULT 0;
        CREATE TABLE task_budgets(root TEXT PRIMARY KEY,attempts INTEGER NOT NULL,requests INTEGER NOT NULL,tools INTEGER NOT NULL,output INTEGER NOT NULL);
        CREATE TABLE task_recovery(task TEXT PRIMARY KEY REFERENCES tasks(id),root TEXT REFERENCES task_budgets(root),attempt INTEGER NOT NULL,parent TEXT,checkpoint TEXT,revision INTEGER NOT NULL DEFAULT 0,consumed TEXT);
        CREATE TABLE reconciliations(task TEXT PRIMARY KEY REFERENCES tasks(id),at INTEGER NOT NULL);
        PRAGMA user_version=6; COMMIT;`);
      this.db.exec(
        "UPDATE tasks SET lease_expires=0,control_revision=control_revision+1 WHERE lease_expires>0",
      );
      this.db.exec(
        "UPDATE executions SET status='interrupted' WHERE status='running'",
      );
      // Unknown outcomes require reconciliation; never retry a mutation after restart.
      this.db.exec(
        "UPDATE proposals SET status='interrupted' WHERE status='applying'; UPDATE change_journal SET state='interrupted' WHERE state='applying'",
      );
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
    const recovery = this.db
      .prepare("SELECT attempt,parent FROM task_recovery WHERE task=?")
      .get(id);
    const details = JSON.parse(String(row.details));
    return {
      ...(recovery
        ? {
            attempt: Number(recovery.attempt),
            ...(recovery.parent
              ? { resumedFrom: String(recovery.parent) }
              : {}),
          }
        : {}),
      taskId: id,
      workspaceId: String(row.workspace),
      status: String(row.status) as TaskSnapshot["status"],
      revision: Number(row.revision),
      entryCount: Number(row.count),
      latestSeq: Number(last?.n ?? 0),
      mode: row.mode as TaskSnapshot["mode"],
      controlRevision: Number(row.control_revision),
      leaseExpiresAt: Number(row.lease_expires),
      ...(row.mode === "read" ? details : details.inspection ? { inspection: details.inspection } : {}),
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
  completeInspection(id: string, inspection: InspectionSummary) {
    if (this.snapshot(id).mode !== "inspect") throw new AgentError("forbidden");
    this.transaction(() => {
      this.db.prepare("UPDATE tasks SET status='completed',count=?,details=?,revision=revision+1 WHERE id=?")
        .run(inspection.entryCount, JSON.stringify({ inspection }), id);
      this.append(id, { type: "task.completed", entryCount: inspection.entryCount, inspection });
    });
  }
  create(
    workspace: string,
    owner: string,
    details?: {
      modelId: string;
      profileRevision: string;
      prompt: string;
      previousTaskId?: string;
      contextRefs?: TaskSnapshot["contextRefs"];
      allowChangeProposals?: boolean;
      allowCommandProposals?: boolean;
    },
  ) {
    const id = randomUUID();
    this.db
      .prepare(
        "INSERT INTO tasks(id,workspace,owner,status,revision,mode,details,lease_expires) VALUES (?,?,?,?,?,?,?,?)",
      )
      .run(
        id,
        workspace,
        owner,
        "queued",
        0,
        details ? "read" : "inspect",
        JSON.stringify(details ? { ...details, answer: "" } : {}),
        Date.now() + CONTROL_LEASE_MS,
      );
    this.append(id, { type: "task.status", status: "queued" });
    return id;
  }
  answer(id: string, text: string) {
    this.transaction(() => {
      const task = this.snapshot(id);
      const details = {
        modelId: task.modelId,
        profileRevision: task.profileRevision,
        prompt: task.prompt,
        ...(task.previousTaskId ? { previousTaskId: task.previousTaskId } : {}),
        ...(task.allowCommandProposals ? { allowCommandProposals: true } : {}),
        ...(task.allowChangeProposals ? { allowChangeProposals: true } : {}),
        ...(task.contextRefs ? { contextRefs: task.contextRefs } : {}),
        answer: (task.answer ?? "") + text,
      };
      this.db
        .prepare("UPDATE tasks SET details=?,revision=revision+1 WHERE id=?")
        .run(JSON.stringify(details), id);
      this.append(id, { type: "assistant.delta", text });
    });
  }
  events(id: string, after: number): AgentEvent[] {
    return this.db
      .prepare("SELECT data FROM events WHERE task=? AND seq>? ORDER BY seq")
      .all(id, after)
      .map((row) => JSON.parse(String(row.data)) as AgentEvent);
  }
}
