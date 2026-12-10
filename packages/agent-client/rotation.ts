import { AgentError } from "@omnidesk/agent-protocol";
// A late refresh must never resurrect a disconnected/repaired session.
export async function rotateGrant<T>(
  captured: T,
  current: () => T | undefined,
  rotate: (value: T) => Promise<T>,
  commit: (value: T) => void,
  discard: (value: T) => Promise<void>,
) {
  const next = await rotate(captured);
  if (current() !== captured) {
    await discard(next).catch(() => {});
    throw new AgentError("unauthorized");
  }
  commit(next);
  return next;
}
