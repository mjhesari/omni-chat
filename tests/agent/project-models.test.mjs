import test from "node:test";
import assert from "node:assert/strict";
import { loadApp } from "../../scripts/load-app-typescript.mjs";
const { agentAdapter } = loadApp("./lib/adapters/agent.ts");
const { connectionAdapter } = loadApp("./lib/adapters/connection.ts");
const { loadProjectModels, prepareProjectModel, preferredProjectModel } = loadApp("./features/agent/project-models.ts");
const signal = () => new AbortController().signal;
const unconfigured = { configured: false, targets: [] };
const ready = (status = "unknown") => ({ configured: true, revision: "fixture-revision", targets: [{ id: "fixture/model", kind: "model", provider: "fixture", status }] });
async function adapters(agent, connection, run) {
  const originalAgent = { ...agentAdapter }, originalConnection = { ...connectionAdapter };
  Object.assign(agentAdapter, agent); Object.assign(connectionAdapter, connection);
  try { await run(); }
  finally { Object.assign(agentAdapter, originalAgent); Object.assign(connectionAdapter, originalConnection); }
}

test("managed projects adopt an existing live connection without a manual UI gate or inference", async () => {
  const calls = [];
  let reads = 0;
  await adapters({
    gateway: async () => (++reads === 1 ? unconfigured : ready()),
    adoptGateway: async (revision) => { calls.push(revision); },
    probeModel: async () => { assert.fail("Loading the composer must not consume inference quota"); },
  }, { read: async () => ({ revision: "saved", mode: "gateway", hasApiKey: true }) }, async () => {
    const view = await loadProjectModels(true, signal());
    assert.equal(view.configured, true);
    assert.deepEqual(calls, ["saved"]);
  });
});

test("missing live credentials leave an actionable unconfigured state; manual runtimes retain adoption approval", async () => {
  await adapters({ gateway: async () => unconfigured, adoptGateway: async () => assert.fail("No automatic adoption") }, {
    read: async () => ({ revision: "saved", mode: "mock", hasApiKey: false }),
  }, async () => assert.equal((await loadProjectModels(true, signal())).configured, false));
  await adapters({ gateway: async () => unconfigured }, {
    read: async () => assert.fail("Manual runtime connection requires its explicit adoption action"),
  }, async () => assert.equal((await loadProjectModels(false, signal())).configured, false));
});

test("first send verifies exactly the selected model and uses the verified view", async () => {
  const calls = [];
  const checked = ready("verified");
  let reads = 0;
  await adapters({
    probeModel: async (model, revision) => { calls.push([model, revision]); },
    gateway: async () => (++reads === 1 ? ready() : checked),
  }, {}, async () => {
    assert.equal(await prepareProjectModel(ready(), "fixture/model", signal()), checked);
    assert.deepEqual(calls, [["fixture/model", "fixture-revision"]]);
  });
});

test("verified models incur no extra check and failed checks never enable a task or choose a fallback", async () => {
  await adapters({ probeModel: async () => assert.fail("Already verified"), gateway: async () => ready("verified") }, {}, async () => {
    const checked = ready("verified");
    assert.deepEqual(await prepareProjectModel(checked, "fixture/model", signal()), checked);
  });
  await adapters({ gateway: async () => ready(), probeModel: async () => { throw new Error("probe_failed"); } }, {}, async () => {
    await assert.rejects(prepareProjectModel(ready(), "fixture/model", signal()), /probe_failed/);
  });
  await adapters({ probeModel: async () => {}, gateway: async () => ready("unsupported") }, {}, async () => {
    await assert.rejects(prepareProjectModel(ready(), "fixture/model", signal()), /model_unverified/);
  });
  await assert.rejects(prepareProjectModel(unconfigured, "missing", signal()), /connection_not_ready/);
});

test("existing combo-only inventory is selectable and verified under its original ID", async () => {
  const combo = { ...ready(), targets: [{ id: "fixture/combo", kind: "combo", provider: "combo", status: "unknown" }] };
  const checked = { ...combo, targets: [{ ...combo.targets[0], status: "verified" }] };
  const calls = [];
  assert.equal(preferredProjectModel(combo), "fixture/combo");
  assert.equal(preferredProjectModel({ ...combo, targets: [...ready().targets, ...combo.targets] }), "fixture/combo");
  assert.equal(preferredProjectModel({ ...combo, targets: [...ready().targets, ...combo.targets] }, "fixture/model"), "fixture/model");
  let reads = 0;
  await adapters({ probeModel: async (id, revision) => { calls.push([id, revision]); }, gateway: async () => (++reads === 1 ? combo : checked) }, {}, async () => {
    assert.equal(await prepareProjectModel(combo, "fixture/combo", signal()), checked);
    assert.deepEqual(calls, [["fixture/combo", "fixture-revision"]]);
  });
});

test("legacy combo-blocked runtime is reported without issuing another doomed probe", async () => {
  const legacy = { ...ready(), targets: [{ id: "fixture/combo", kind: "combo", provider: "combo", status: "combo_blocked" }] };
  await adapters({ gateway: async () => legacy, probeModel: async () => assert.fail("Legacy runtime must be restarted, not probed repeatedly") }, {}, async () => {
    await assert.rejects(prepareProjectModel(legacy, "fixture/combo", signal()), /runtime_outdated/);
  });
});

test("current revision replaces cached evidence and retries only a changed-profile conflict once", async () => {
  const original = ready("verified");
  const changed = { ...ready(), revision: "new-revision" };
  const checked = { ...changed, targets: [{ ...changed.targets[0], status: "verified" }] };
  const calls = [];
  let reads = 0;
  await adapters({ gateway: async () => (++reads === 1 ? changed : checked), probeModel: async (id, revision) => calls.push([id, revision]) }, {}, async () => {
    assert.equal(await prepareProjectModel(original, "fixture/model", signal()), checked);
    assert.deepEqual(calls, [["fixture/model", "new-revision"]]);
  });
  calls.length = 0; reads = 0;
  await adapters({
    gateway: async () => (++reads === 1 ? ready() : reads === 2 ? changed : checked),
    probeModel: async (id, revision) => {
      calls.push([id, revision]);
      if (calls.length === 1) throw Object.assign(new Error("conflict"), { code: "conflict" });
    },
  }, {}, async () => {
    assert.equal(await prepareProjectModel(ready(), "fixture/model", signal()), checked);
    assert.deepEqual(calls, [["fixture/model", "fixture-revision"], ["fixture/model", "new-revision"]]);
  });
});

test("same-revision conflicts do not loop and removed selections never switch to a different combo", async () => {
  let probes = 0;
  await adapters({ gateway: async () => ready(), probeModel: async () => { probes++; throw Object.assign(new Error("conflict"), { code: "conflict" }); } }, {}, async () => {
    await assert.rejects(prepareProjectModel(ready(), "fixture/model", signal()), /conflict/);
    assert.equal(probes, 1);
  });
  await adapters({ gateway: async () => ({ ...ready(), targets: [{ id: "other-combo", kind: "combo", status: "verified" }] }), probeModel: async () => assert.fail("Do not silently change the selected target") }, {}, async () => {
    await assert.rejects(prepareProjectModel(ready(), "fixture/model", signal()), /target_unavailable/);
  });
});
