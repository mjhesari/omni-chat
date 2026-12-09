import { AgentError } from "@omnidesk/agent-protocol";
export function validateLocation(
  trusted: boolean,
  remote: string | undefined,
  folders: readonly { scheme: string; path: string }[],
) {
  if (
    !trusted ||
    remote ||
    folders.length !== 1 ||
    folders[0].scheme !== "file"
  )
    throw new AgentError("forbidden");
  return folders[0].path;
}
