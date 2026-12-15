import { AgentError, type GatewayView } from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { connectionAdapter } from "@/lib/adapters/connection";

export function preferredProjectModel(view: GatewayView, preferred = "") {
  return view.targets.find((model) => model.id === preferred)?.id
    ?? view.targets.find((model) => model.kind === "combo")?.id
    ?? view.targets.find((model) => model.status === "verified")?.id
    ?? view.targets[0]?.id
    ?? "";
}

export async function loadProjectModels(managed: boolean, signal: AbortSignal) {
  let view = await agentAdapter.gateway(signal);
  if (managed && !view.configured) {
    const saved = await connectionAdapter.read(signal);
    if (saved.mode === "gateway" && saved.hasApiKey) {
      await agentAdapter.adoptGateway(saved.revision, signal);
      view = await agentAdapter.gateway(signal);
    }
  }
  return view;
}

export class ProjectModelError extends Error {
  constructor(public code: "runtime_outdated" | "target_unavailable" | "connection_not_ready") {
    super(code);
    this.name = "ProjectModelError";
  }
}

function selectedTarget(view: GatewayView, modelId: string) {
  if (!view.configured || !view.revision) throw new ProjectModelError("connection_not_ready");
  const target = view.targets.find((model) => model.id === modelId);
  if (!target) throw new ProjectModelError("target_unavailable");
  if (target.kind === "combo" && target.status === "combo_blocked")
    throw new ProjectModelError("runtime_outdated");
  return target;
}

// Read current membership/revision before checking the exact selected target.
// Retry once only if the connection revision actually changed. Never substitute
// another target, replay a task, or treat an unsuccessful tool check as verified.
export async function prepareProjectModel(view: GatewayView, modelId: string, signal: AbortSignal) {
  if (!view.configured || !view.revision) throw new ProjectModelError("connection_not_ready");
  let current = await agentAdapter.gateway(signal);
  for (let attempt = 0; attempt < 2; attempt++) {
    if (selectedTarget(current, modelId).status === "verified") return current;
    try {
      await agentAdapter.probeModel(modelId, current.revision!, signal);
      const checked = await agentAdapter.gateway(signal);
      const target = selectedTarget(checked, modelId);
      if (checked.revision !== current.revision) throw new AgentError("conflict");
      if (target.status !== "verified") throw new AgentError("model_unverified");
      return checked;
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? error.code : "";
      if (attempt > 0 || signal.aborted || !["conflict", "model_unverified"].includes(String(code))) throw error;
      const next = await agentAdapter.gateway(signal);
      selectedTarget(next, modelId);
      if (next.revision === current.revision) throw error;
      current = next;
    }
  }
  throw new AgentError("conflict");
}
