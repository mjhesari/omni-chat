import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DockerExecutor } from "../../packages/local-agent/dist/execution/container.js";
const image = process.env.OMNIDESK_TEST_IMAGE;
const enabled = Boolean(image);
function driver() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m5-docker-"));
  return {
    temp,
    executor: new DockerExecutor({
      executable: "/usr/local/bin/docker",
      socket: path.join(os.homedir(), ".docker/run/docker.sock"),
      image,
      configDir: path.join(temp, "docker"),
    }),
  };
}
test(
  "real local container runs node tests without network/host mounts and retains source changes only as output",
  { skip: !enabled },
  async () => {
    const { temp, executor } = driver();
    let output = "";
    const source = String.raw`const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),net=require('node:net');
test('isolated fixture',async()=>{
 assert.notEqual(process.getuid(),0);
 assert.equal(fs.existsSync('/var/run/docker.sock'),false);
 assert.equal(fs.existsSync('/work/project/.env.local'),false);
 assert.throws(()=>fs.writeFileSync('/outside.txt','denied'));
 assert.equal(fs.readFileSync('/sys/fs/cgroup/memory.max','utf8').trim(),'268435456');
 assert.equal(fs.readFileSync('/sys/fs/cgroup/pids.max','utf8').trim(),'64');
 await new Promise((resolve,reject)=>{const s=net.connect({host:'1.1.1.1',port:80});s.setTimeout(300);s.once('connect',()=>{s.destroy();reject(Error('network escaped'));});s.once('error',resolve);s.once('timeout',()=>{s.destroy();resolve();});});
 fs.writeFileSync('result.ts','export const result = true;\n');
 console.log('fixture passed');
});`;
    try {
      await executor.ready();
      const result = await executor.execute(
        "omnidesk-" + randomUUID(),
        "node-test",
        [{ path: "sandbox.test.cjs", content: source, sha256: "fixture" }],
        (text) => {
          output += text;
        },
        new AbortController().signal,
      );
      assert.equal(result.exitCode, 0, output);
      assert.match(output, /fixture passed/);
      assert.ok(result.files.some((f) => f.path === "result.ts"));
      assert.equal(fs.existsSync(path.join(temp, "result.ts")), false);
      const build = await executor.execute(
        "omnidesk-" + randomUUID(),
        "npm-build",
        [
          {
            path: "package.json",
            sha256: "fixture",
            content: JSON.stringify({
              name: "isolated-fixture",
              version: "1.0.0",
              scripts: { build: "node build.cjs" },
            }),
          },
          {
            path: "build.cjs",
            sha256: "fixture",
            content:
              "require('node:fs').writeFileSync('built.ts','export const built = true;');console.log('built');",
          },
        ],
        (text) => {
          output += text;
        },
        new AbortController().signal,
      );
      assert.equal(build.exitCode, 0, output);
      assert.ok(build.files.some((f) => f.path === "built.ts"));
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  },
);
test(
  "real cancel removes container descendants; output flood hits the fixed bound",
  { skip: !enabled },
  async () => {
    const { temp, executor } = driver();
    try {
      const c = new AbortController(),
        name = "omnidesk-" + randomUUID();
      let started = false;
      const running = executor.execute(
        name,
        "node-test",
        [
          {
            path: "hang.test.cjs",
            sha256: "fixture",
            content:
              "const cp=require('node:child_process');cp.spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});console.log('ready');setInterval(()=>{},1000);",
          },
        ],
        () => {
          started = true;
          c.abort();
        },
        c.signal,
      );
      await assert.rejects(running);
      assert.equal(started, true);
      const { execFileSync } = await import("node:child_process");
      const names = execFileSync(
        "/usr/local/bin/docker",
        [
          "--host",
          "unix://" + path.join(os.homedir(), ".docker/run/docker.sock"),
          "ps",
          "--all",
          "--filter",
          "name=^/" + name + "$",
          "--format",
          "{{.Names}}",
        ],
        { encoding: "utf8" },
      );
      assert.equal(names.trim(), "");
      await assert.rejects(
        executor.execute(
          "omnidesk-" + randomUUID(),
          "node-test",
          [
            {
              path: "flood.test.cjs",
              sha256: "fixture",
              content: "console.log('x'.repeat(40000));",
            },
          ],
          () => {},
          new AbortController().signal,
        ),
      );
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  },
);
