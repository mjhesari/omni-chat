import { AgentError, record, string } from "@omnidesk/agent-protocol";
import { readBoundedJson, type InferenceProfile } from "../transport.js";
import type { ModelTarget } from "../targets.js";
/** Operator-side lookup only. Management credentials never cross the ModelPort. */
export async function lookupIndependentModel(
  profile: InferenceProfile & { managementKey?: string },
  model: string,
  signal: AbortSignal,
): Promise<ModelTarget> {
  let response: Response;
  try {
    response = await fetch(profile.baseUrl + "/api/models?withLimits=1", {
      headers: {
        Authorization: "Bearer " + (profile.managementKey || profile.apiKey),
        Accept: "application/json",
      },
      redirect: "error",
      cache: "no-store",
      signal,
    });
  } catch {
    signal.throwIfAborted();
    throw new AgentError("gateway_error");
  }
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get("content-type")?.startsWith("application/json")
  ) {
    await response.body?.cancel();
    throw new AgentError("gateway_error");
  }
  const value = record(await readBoundedJson(response.body));
  if (!Array.isArray(value.models) || value.models.length > 10000)
    throw new AgentError("invalid_model_response");
  const row = value.models.map(record).find((v) => v.fullModel === model);
  if (!row || row.available !== true || row.provider === "combo")
    throw new AgentError("model_unverified");
  return { id: model, kind: "model", provider: string(row.provider, 100) };
}
