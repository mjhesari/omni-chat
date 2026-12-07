/** Internal prototype data; never an asserted OmniRoute combo API schema. */
export interface ComboRecord {
  id: string;
  name: string;
  description?: string;
  strategy?: string;
  modelRefs?: string[];
  status: "available" | "unavailable" | "unknown";
  capabilities?: string[];
  metadata?: Record<string, string>;
  local?: boolean;
  updatedAt?: string;
}

export interface ComboDraft {
  name: string;
  description: string;
  strategy: string;
  modelRefs: string[];
  status: ComboRecord["status"];
}

export type ComboErrors = Partial<Record<keyof ComboDraft | "form", string>>;
export type ComboSaveResult =
  | { ok: true; persisted: boolean; id: string }
  | { ok: false; errors: ComboErrors };

export interface ComboPreviewStep {
  modelId: string;
  result: "succeeded" | "failed" | "skipped";
}
export type ComboPreviewScenario = "primary" | "fallback";
