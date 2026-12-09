import { AgentError, record, string } from "@omnidesk/agent-protocol";
export interface ModelTarget {
  id: string;
  kind: "model" | "combo";
  provider: string;
}
export function normalizeModels(input: unknown): ModelTarget[] {
  const value = record(input);
  if (!Array.isArray(value.data) || value.data.length > 10000)
    throw new AgentError("invalid_model_response");
  const seen = new Set<string>();
  const targets: ModelTarget[] = [];
  for (const raw of value.data) {
    const row = record(raw),
      id = string(row.id, 500);
    if(!id.trim())throw new AgentError('invalid_model_response');
    if (seen.has(id)) continue;
    seen.add(id);
    const modalities = Array.isArray(row.modalities)
      ? row.modalities
      : row.modalities && typeof row.modalities === "object"
        ? record(row.modalities).output
        : undefined;
    const caps =
      row.capabilities && typeof row.capabilities === "object"
        ? record(row.capabilities)
        : {};
    if (
      (Array.isArray(modalities) && !modalities.includes("text")) ||
      caps.chat === false ||
      caps.text === false
    )
      continue;
    targets.push({
      id,
      kind: row.owned_by === "combo" ? "combo" : "model",
      provider:
        typeof row.owned_by === "string"
          ? row.owned_by.slice(0, 100)
          : "OmniRoute",
    });
  }
  return targets;
}
