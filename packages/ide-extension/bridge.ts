import { AgentError, exact, record } from "@omnidesk/agent-protocol";
const ACTIONS = [
  "ready",
  "connect",
  "attach",
  "inspect",
  "ask",
  "selection",
  "clearSelection",
  "takeControl",
  "cancel",
  "copyTask",
  "disconnect",
  "reviewChanges",
  "reviewCommands",
  "resume",
] as const;
export type Action = (typeof ACTIONS)[number];
// Actions only. Paths, prompts, models, task IDs and credentials come from native UI.
export function decodeAction(input: unknown): Action {
  const v = record(input);
  exact(v, ["type"]);
  if (!ACTIONS.includes(v.type as Action))
    throw new AgentError("invalid_request");
  return v.type as Action;
}
