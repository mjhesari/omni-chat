import test from "node:test";
import assert from "node:assert/strict";
import { rotateGrant } from "../../packages/agent-client/dist/index.js";
test("late refresh is discarded without resurrecting a disconnected/replaced session", async () => {
  for (const replacement of [undefined, { id: "new-pair" }]) {
    const captured = { id: "old" };
    let current = captured,
      release,
      discarded = 0;
    const pending = rotateGrant(
      captured,
      () => current,
      () =>
        new Promise((r) => {
          release = r;
        }),
      (value) => {
        current = value;
      },
      async () => {
        discarded++;
      },
    );
    current = replacement;
    release({ id: "rotated" });
    await assert.rejects(pending, (e) => e.code === "unauthorized");
    assert.equal(current, replacement);
    assert.equal(discarded, 1);
  }
});
test("current refresh commits atomically and rotation errors preserve the replacement", async () => {
  const captured = { id: "old" },
    next = { id: "rotated" };
  let current = captured;
  assert.equal(
    await rotateGrant(
      captured,
      () => current,
      async () => next,
      (v) => {
        current = v;
      },
      async () => {
        throw Error("unexpected");
      },
    ),
    next,
  );
  assert.equal(current, next);
  await assert.rejects(
    rotateGrant(
      captured,
      () => current,
      async () => {
        throw Error("fixture");
      },
      () => {
        throw Error("must not commit");
      },
      async () => {},
    ),
  );
  assert.equal(current, next);
});
