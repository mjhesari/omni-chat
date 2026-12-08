import { validGenerationParameters } from "../generation";
import type { Preferences } from "../types/preferences";

export const preferencesStorageKey = "omnidesk.preferences.v1";
function safePreferences(value: unknown): Preferences {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid preferences");
  const p = value as Record<string, unknown>;
  if (
    typeof p.workspaceName !== "string" ||
    !p.workspaceName.trim() ||
    p.workspaceName.trim().length > 60 ||
    (p.language !== "fa" && p.language !== "en") ||
    p.theme !== "dark" ||
    typeof p.defaultTargetId !== "string" ||
    p.defaultTargetId.length > 500 ||
    !validGenerationParameters(p.generation) ||
    !["standard", "large"].includes(String(p.textSize)) ||
    typeof p.reduceMotion !== "boolean" ||
    typeof p.showModelCapabilities !== "boolean" ||
    typeof p.showMockAttachments !== "boolean"
  )
    throw new Error("Invalid preferences");
  return {
    workspaceName: p.workspaceName.trim(),
    language: p.language,
    theme: "dark",
    defaultTargetId: p.defaultTargetId,
    generation: {
      temperature: p.generation.temperature,
      maxTokens: p.generation.maxTokens,
      systemPrompt: p.generation.systemPrompt,
    },
    textSize: p.textSize as Preferences["textSize"],
    reduceMotion: p.reduceMotion,
    showModelCapabilities: p.showModelCapabilities,
    showMockAttachments: p.showMockAttachments,
  };
}
export function readPreferences(): Preferences | null {
  const raw = localStorage.getItem(preferencesStorageKey);
  if (raw === null) return null;
  if (raw.length > 40000) throw new Error("Oversized preferences");
  const value: unknown = JSON.parse(raw);
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1
  )
    throw new Error("Invalid preferences version");
  return safePreferences(value);
}
export function savePreferences(preferences: Preferences): void {
  // Validate and whitelist fields; secrets and arbitrary caller fields never persist.
  localStorage.setItem(
    preferencesStorageKey,
    JSON.stringify({ version: 1, ...safePreferences(preferences) }),
  );
}
