/**
 * M0 capability probes only. Not an Agent Runtime or a production path sandbox.
 * Uses owned temporary fixtures, an ephemeral loopback HTTP fixture and synthetic
 * credentials. No project content, environment files, child processes or models.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

const checks = [];
async function check(name, action) {
  try {
    await action();
    checks.push({ name, status: "passed" });
  } catch (error) {
    checks.push({
      name,
      status: "failed",
      reason: error?.code ?? error?.name ?? "probe_failed",
    });
  }
}
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m0-"));
const workspace = path.join(directory, "workspace");
const sibling = path.join(directory, "workspace-other");
const digest = (text) => createHash("sha256").update(text).digest();

// Conservative fixture policy, deliberately not exported/reused by the app.
// It does not solve a concurrent replacement of a parent directory after checks.
function fixtureRead(root, relative) {
  assert.equal(typeof relative, "string");
  const parts = relative.split("/");
  assert.ok(
    relative &&
      !/[\\\0:%]/.test(relative) &&
      !path.posix.isAbsolute(relative) &&
      parts.every((part) => part && part !== "." && part !== ".."),
  );
  assert.ok(
    parts.every(
      (part) =>
        ![".git", "node_modules", ".omnidesk"].includes(part.toLowerCase()) &&
        !/^\.env(?:\.|$)/i.test(part) &&
        !/\.(?:pem|key)$/i.test(part),
    ),
  );
  const canonical = fs.realpathSync(root);
  let candidate = canonical;
  for (const part of parts) {
    candidate = path.join(candidate, part);
    const stat = fs.lstatSync(candidate);
    assert.equal(stat.isSymbolicLink(), false);
  }
  const resolved = fs.realpathSync(candidate);
  const inside = path.relative(canonical, resolved);
  assert.ok(
    inside && !inside.startsWith(`..${path.sep}`) && !path.isAbsolute(inside),
  );
  assert.ok(Number.isInteger(fs.constants.O_NOFOLLOW));
  const descriptor = fs.openSync(
    candidate,
    fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW,
  );
  try {
    const stat = fs.fstatSync(descriptor);
    assert.ok(stat.isFile());
    assert.equal(stat.nlink, 1);
    assert.ok(stat.size <= 256 * 1024);
    return fs.readFileSync(descriptor, "utf8");
  } finally {
    fs.closeSync(descriptor);
  }
}

let server;
try {
  fs.mkdirSync(workspace, { mode: 0o700 });
  fs.mkdirSync(sibling, { mode: 0o700 });
  fs.mkdirSync(path.join(workspace, "nested"));
  fs.writeFileSync(path.join(workspace, "nested", "ok.txt"), "fixture-text", {
    mode: 0o600,
  });
  fs.writeFileSync(path.join(workspace, ".env.local"), "fixture-private-value");
  fs.writeFileSync(path.join(sibling, "outside.txt"), "outside-fixture");

  await check("workspace: bounded selected-root read", () => {
    assert.equal(fixtureRead(workspace, "nested/ok.txt"), "fixture-text");
  });
  for (const [index, value] of [
    "../workspace-other/outside.txt",
    "nested/../../workspace-other/outside.txt",
    "/outside.txt",
    "C:\\outside.txt",
    "\\\\server\\share\\outside.txt",
    "nested/..",
    "nested\\ok.txt",
    "%2e%2e/outside.txt",
    "nested/\0bad",
    "file:stream",
  ].entries()) {
    await check(
      `workspace: reject ambiguous or escaping path ${index + 1}`,
      () => {
        assert.throws(() => fixtureRead(workspace, value));
      },
    );
  }
  await check("workspace: sensitive fixture is denied", () => {
    assert.throws(() => fixtureRead(workspace, ".env.local"));
  });
  await check("workspace: oversized fixture is denied", () => {
    fs.writeFileSync(
      path.join(workspace, "large.txt"),
      Buffer.alloc(256 * 1024 + 1),
    );
    assert.throws(() => fixtureRead(workspace, "large.txt"));
  });
  await check("workspace: leaf symlink to sibling is denied", () => {
    fs.symlinkSync(
      path.join(sibling, "outside.txt"),
      path.join(workspace, "link.txt"),
    );
    assert.throws(() => fixtureRead(workspace, "link.txt"));
  });
  await check("workspace: replaced parent symlink is denied at recheck", () => {
    assert.equal(fixtureRead(workspace, "nested/ok.txt"), "fixture-text");
    fs.renameSync(
      path.join(workspace, "nested"),
      path.join(workspace, "original"),
    );
    fs.symlinkSync(sibling, path.join(workspace, "nested"), "dir");
    assert.throws(() => fixtureRead(workspace, "nested/outside.txt"));
  });
  await check("workspace: hard-linked fixture is denied", () => {
    fs.linkSync(
      path.join(sibling, "outside.txt"),
      path.join(workspace, "hardlink.txt"),
    );
    assert.throws(() => fixtureRead(workspace, "hardlink.txt"));
  });
  await check("filesystem: owner-only temporary file and directory", () => {
    assert.equal(fs.statSync(workspace).mode & 0o777, 0o700);
    assert.equal(
      fs.statSync(path.join(workspace, "original", "ok.txt")).mode & 0o777,
      0o600,
    );
  });
  await check("filesystem: leaf open refuses symlink with O_NOFOLLOW", () => {
    assert.throws(
      () =>
        fs.openSync(
          path.join(workspace, "link.txt"),
          fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW,
        ),
      (error) => error.code === "ELOOP",
    );
  });
  await check(
    "storage: SQLite rollback, atomic status/event write and reopen",
    async () => {
      const { DatabaseSync } = await import("node:sqlite");
      const filename = path.join(directory, "fixture.sqlite");
      let db = new DatabaseSync(filename);
      try {
        db.exec(
          "PRAGMA foreign_keys=ON; CREATE TABLE task(id TEXT PRIMARY KEY, status TEXT); CREATE TABLE event(seq INTEGER PRIMARY KEY, task_id TEXT REFERENCES task(id), kind TEXT)",
        );
        db.exec(
          "BEGIN; INSERT INTO task VALUES ('fixture', 'running'); INSERT INTO event VALUES (1, 'fixture', 'started'); ROLLBACK",
        );
        assert.equal(db.prepare("SELECT count(*) AS n FROM task").get().n, 0);
        assert.equal(db.prepare("SELECT count(*) AS n FROM event").get().n, 0);
        db.exec(
          "BEGIN; INSERT INTO task VALUES ('fixture', 'running'); INSERT INTO event VALUES (1, 'fixture', 'started'); COMMIT",
        );
        assert.throws(() =>
          db.exec("INSERT INTO event VALUES (2, 'missing', 'invalid')"),
        );
        assert.throws(() =>
          db.exec("INSERT INTO event VALUES (1, 'fixture', 'duplicate')"),
        );
        db.close();
        db = new DatabaseSync(filename);
        assert.equal(
          db.prepare("SELECT status FROM task WHERE id='fixture'").get().status,
          "running",
        );
        assert.equal(db.prepare("SELECT count(*) AS n FROM event").get().n, 1);
      } finally {
        db.close();
      }
    },
  );
  await check(
    "pairing: fixture code expires, is single-use and bound to workspace/client",
    () => {
      let now = 1000;
      const code = randomBytes(16).toString("hex");
      const pending = {
        hash: digest(code),
        workspaceId: "fixture-workspace",
        clientId: "fixture-client",
        expiresAt: now + 300000,
        used: false,
      };
      const redeem = (candidate, rootId, clientId) => {
        assert.equal(pending.used, false);
        assert.ok(now < pending.expiresAt);
        assert.equal(rootId, pending.workspaceId);
        assert.equal(clientId, pending.clientId);
        assert.ok(timingSafeEqual(digest(candidate), pending.hash));
        pending.used = true;
      };
      assert.throws(() => redeem(code, "other-workspace", "fixture-client"));
      assert.throws(() => redeem(code, "fixture-workspace", "other-client"));
      assert.throws(() =>
        redeem("wrong", "fixture-workspace", "fixture-client"),
      );
      now = pending.expiresAt;
      assert.throws(() => redeem(code, "fixture-workspace", "fixture-client"));
      now = 1001;
      redeem(code, "fixture-workspace", "fixture-client");
      assert.throws(() => redeem(code, "fixture-workspace", "fixture-client"));
    },
  );

  const token = randomBytes(32).toString("hex");
  let expectedHost;
  server = http.createServer((request, response) => {
    const supplied = digest(request.headers.authorization ?? "");
    const valid =
      request.headers.host === expectedHost &&
      !request.headers.origin &&
      timingSafeEqual(supplied, digest(`Bearer ${token}`));
    if (!valid) {
      response.writeHead(403, { "Cache-Control": "no-store" });
      response.end();
      return;
    }
    if (request.method !== "GET" || request.url !== "/fixture") {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    response.end(JSON.stringify({ fixture: true }));
  });
  await check(
    "transport: ephemeral listener binds only literal loopback",
    async () => {
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });
      const address = server.address();
      assert.equal(address.address, "127.0.0.1");
      expectedHost = `127.0.0.1:${address.port}`;
    },
  );
  const request = (headers = {}, requestPath = "/fixture") =>
    new Promise((resolve, reject) => {
      const address = server.address();
      if (!address || !expectedHost) {
        reject(new Error("listener_unavailable"));
        return;
      }
      const req = http.get(
        {
          hostname: "127.0.0.1",
          port: address.port,
          path: requestPath,
          headers,
          timeout: 2000,
        },
        (res) => {
          res.resume();
          res.on("end", () =>
            resolve({
              status: res.statusCode,
              cors: res.headers["access-control-allow-origin"],
            }),
          );
        },
      );
      req.on("error", reject);
      req.on("timeout", () => req.destroy(new Error("fixture_timeout")));
    });
  await check("transport: missing credential is denied", async () =>
    assert.equal((await request()).status, 403),
  );
  await check("transport: wrong credential is denied", async () =>
    assert.equal(
      (await request({ Authorization: "Bearer fixture-wrong" })).status,
      403,
    ),
  );
  await check("transport: valid native credential succeeds", async () =>
    assert.equal(
      (await request({ Authorization: `Bearer ${token}` })).status,
      200,
    ),
  );
  await check(
    "transport: hostile Origin denied even with credential",
    async () =>
      assert.equal(
        (
          await request({
            Authorization: `Bearer ${token}`,
            Origin: "https://untrusted.invalid",
          })
        ).status,
        403,
      ),
  );
  await check("transport: wrong Host denied even with credential", async () =>
    assert.equal(
      (
        await request({
          Authorization: `Bearer ${token}`,
          Host: "untrusted.invalid",
        })
      ).status,
      403,
    ),
  );
  await check("transport: no browser CORS grant", async () =>
    assert.equal(
      (await request({ Authorization: `Bearer ${token}` })).cors,
      undefined,
    ),
  );
  await check("transport: no filesystem or execution endpoint", async () =>
    assert.equal(
      (await request({ Authorization: `Bearer ${token}` }, "/commands")).status,
      404,
    ),
  );
} finally {
  if (server?.listening) {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
  fs.rmSync(directory, { recursive: true, force: true });
}

console.log(
  JSON.stringify(
    {
      phase: "M0-foundation-probes",
      environment: {
        node: process.version,
        platform: process.platform,
        arch: process.arch,
      },
      checks,
      summary: {
        passed: checks.filter((c) => c.status === "passed").length,
        failed: checks.filter((c) => c.status === "failed").length,
      },
      limits: {
        runtimeImplemented: false,
        freeCommandExecution: "disabled",
        projectAccess: "not_attempted",
        concurrentParentRaceSafety: "not_verified",
        productionPairing: "not_implemented",
        containerExecution: "not_tested",
        toolCapableModel: "not_tested",
        ideExtension: "not_implemented",
      },
    },
    null,
    2,
  ),
);
if (checks.some((c) => c.status === "failed")) process.exitCode = 1;
