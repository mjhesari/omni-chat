import type { GenerationParameters } from "./types/chat";

export const defaultParameters: GenerationParameters = {
  temperature: 0.7,
  maxTokens: 2048,
  systemPrompt: "",
};
export function validGenerationParameters(
  value: unknown,
): value is GenerationParameters {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<GenerationParameters>;
  return (
    typeof p.temperature === "number" &&
    Number.isFinite(p.temperature) &&
    p.temperature >= 0 &&
    p.temperature <= 2 &&
    typeof p.maxTokens === "number" &&
    Number.isInteger(p.maxTokens) &&
    p.maxTokens >= 64 &&
    p.maxTokens <= 8192 &&
    typeof p.systemPrompt === "string" &&
    p.systemPrompt.length <= 4000
  );
}
