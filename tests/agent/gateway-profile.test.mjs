import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { GatewayService } from "../../packages/local-agent/dist/model/gateway.js";
import { Store } from "../../packages/local-agent/dist/storage/sqlite.js";
import {
  WorkspaceFiles,
  registerRoot,
} from "../../packages/local-agent/dist/workspace/files.js";
import { readProfile } from "../../packages/omniroute-client/dist/node/profile.js";
import { createModelGateway } from "../fixtures/model-gateway.mjs";
import { AgentError } from "../../packages/agent-protocol/dist/index.js";
test("local profile confirmation, private canonical data, probe membership and revision invalidation", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m2-profile-")),
    root = path.join(dir, "project"),
    state = path.join(dir, "state");
  fs.mkdirSync(root);
  fs.mkdirSync(state, { mode: 0o700 });
  fs.mkdirSync(path.join(root, "app"));
  fs.writeFileSync(path.join(root, "app/page.tsx"), "Workspace fixture");
  const gateway = await createModelGateway(),
    store = new Store(path.join(state, "runtime.sqlite"));
  let allow = false;
  const service = new GatewayService(
    state,
    store,
    new WorkspaceFiles(registerRoot(root, state)),
    async () => allow,
  );
  const saved = {
    version: 1,
    revision: randomUUID(),
    name: "Fixture",
    baseUrl: gateway.baseUrl,
    apiKey: "fixture-inference",
    managementKey: "fixture-management",
    chatMode: "gateway",
    managementMode: "gateway",
  };
  try {
    await assert.rejects(service.adopt(saved), /forbidden/);
    allow = true;
    await assert.rejects(
      service.adopt(saved, () => {
        throw new AgentError("unauthorized");
      }),
      /unauthorized/,
    );
    assert.equal(service.profile(), undefined);
    const adoption = await service.adopt(saved);
    assert.equal(
      (await service.targets(new AbortController().signal)).configured,
      false,
    );
    service.commit({
      profileId: adoption.pointer.profileId,
      revision: adoption.revision,
    });
    const view = await service.targets(new AbortController().signal);
    assert.equal(view.targets[0].status, "unknown");
    assert.equal(view.targets[1].status, "unknown");
    assert.ok(!JSON.stringify(view).includes("fixture-inference"));
    const start = {
      type: "task.start",
      mode: "read",
      modelId: "fixture/model",
      profileRevision: adoption.revision,
      prompt: "Explain",
      allowWorkspaceContext: true,
    };
    assert.throws(() => service.validate(start), /model_unverified/);
    await assert.rejects(
      service.probe(
        {
          modelId: "fixture/unlisted-combo",
          revision: adoption.revision,
          consent: true,
        },
        new AbortController().signal,
      ),
      /model_unverified/,
    );
    assert.equal(gateway.requests.length, 0);
    await assert.rejects(
      service.probe(
        {
          modelId: "fixture/model",
          revision: adoption.revision,
          consent: false,
        },
        new AbortController().signal,
      ),
      /forbidden/,
    );
    await service.probe(
      { modelId: "fixture/model", revision: adoption.revision, consent: true },
      new AbortController().signal,
    );
    assert.equal(gateway.requests.length, 2);
    assert.equal(
      (await service.targets(new AbortController().signal)).targets[0].status,
      "verified",
    );
    assert.equal(
      (await service.targets(new AbortController().signal)).targets[0].provider,
      "fixture",
    );
    const events = [];
    await service.run(
      start,
      (e) => events.push(e),
      new AbortController().signal,
    );
    assert.ok(events.some((e) => e.type === "tool.completed" && e.ok));
    assert.ok(events.some((e) => e.type === "assistant.delta"));
    const searchEvents = [];
    await service.run(
      { ...start, prompt: "search-fixture" },
      (e) => searchEvents.push(e),
      new AbortController().signal,
    );
    assert.ok(
      searchEvents.some(
        (e) =>
          e.type === "tool.completed" && e.name === "workspace_search" && e.ok,
      ),
    );
    assert.ok(!JSON.stringify(gateway.requests).includes("fixture-management"));
    assert.ok(JSON.stringify(gateway.requests).includes("untrusted_context"));
    const comboStart = { ...start, modelId: "fixture/combo" };
    assert.throws(() => service.validate(comboStart), /model_unverified/);
    const beforeCombo = gateway.requests.length;
    await service.probe({ modelId: "fixture/combo", revision: adoption.revision, consent: true }, new AbortController().signal);
    assert.equal(gateway.requests.length - beforeCombo, 2);
    assert.equal(service.validate(comboStart).modelId, "fixture/combo");
    assert.equal((await service.targets(new AbortController().signal)).targets.find((target) => target.id === "fixture/combo").status, "verified");
    const comboEvents = [];
    await service.run(comboStart, (event) => comboEvents.push(event), new AbortController().signal);
    assert.ok(comboEvents.some((event) => event.type === "tool.completed" && event.ok));
    assert.ok(comboEvents.some((event) => event.type === "assistant.delta"));
    assert.ok(gateway.requests.slice(beforeCombo).every((request) => request.model === "fixture/combo"));
    const badComboEvents = [];
    await assert.rejects(service.run({ ...comboStart, prompt: "unknown-tool" }, (event) => badComboEvents.push(event), new AbortController().signal), /invalid_model_response/);
    assert.ok(!badComboEvents.some((event) => event.type === "tool.started"));
    const beforeHidden = gateway.requests.length;
    allow = false;
    await assert.rejects(
      service.probe(
        {
          modelId: "fixture/hidden",
          revision: adoption.revision,
          consent: true,
          operatorSelected: true,
        },
        new AbortController().signal,
      ),
      /forbidden/,
    );
    assert.equal(gateway.requests.length, beforeHidden);
    allow = true;
    await assert.rejects(
      service.probe(
        {
          modelId: "fixture/missing",
          revision: adoption.revision,
          consent: true,
          operatorSelected: true,
        },
        new AbortController().signal,
      ),
      /model_unverified/,
    );
    await service.probe(
      {
        modelId: "fixture/hidden",
        revision: adoption.revision,
        consent: true,
        operatorSelected: true,
      },
      new AbortController().signal,
    );
    assert.equal(
      (await service.targets(new AbortController().signal)).targets.find(
        (x) => x.id === "fixture/hidden",
      ).source,
      "operator",
    );
    const capabilityKey = "cap:" + adoption.revision + ":fixture/model",
      capability = String(
        store.db
          .prepare("SELECT value FROM meta WHERE key=?")
          .get(capabilityKey).value,
      );
    store.db.prepare("UPDATE meta SET value=? WHERE key=?").run(
      JSON.stringify({
        ...JSON.parse(capability),
        contract: "unrelated-contract",
      }),
      capabilityKey,
    );
    assert.throws(() => service.validate(start), /model_unverified/);
    store.db
      .prepare("UPDATE meta SET value=? WHERE key=?")
      .run(capability, capabilityKey);
    await assert.rejects(
      service.update(
        {
          revision: adoption.revision,
          connection: { ...saved, revision: randomUUID() },
        },
        () => {
          throw new AgentError("unauthorized");
        },
      ),
      /unauthorized/,
    );
    assert.equal(service.profile().connection.revision, adoption.revision);
    await service.update({
      revision: adoption.revision,
      connection: { ...saved, revision: randomUUID() },
    });
    assert.throws(() => service.validate(start), /conflict/);
    assert.throws(() => service.validate(comboStart), /conflict/);
    assert.equal((await service.targets(new AbortController().signal)).targets.find((target) => target.id === "fixture/combo").status, "unknown");
    assert.equal(
      (await service.targets(new AbortController().signal)).targets[0].status,
      "unknown",
    );
    fs.chmodSync(service.filename, 0o644);
    assert.throws(() => readProfile(service.filename), /forbidden/);
  } finally {
    store.db.close();
    await gateway.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
