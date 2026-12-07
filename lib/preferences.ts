import { defaultParameters } from "./generation";
import type { ChatTarget } from "./types/chat";
import type {
  Preferences,
  PreferencesDraft,
  PreferenceErrors,
} from "./types/preferences";

export const defaultPreferences: Preferences = {
  workspaceName: "فضای شخصی",
  language: "fa",
  theme: "dark",
  defaultTargetId: "mock/sonnet",
  generation: { ...defaultParameters },
  textSize: "standard",
  reduceMotion: false,
  showModelCapabilities: true,
  showMockAttachments: true,
};
export function preferenceDraft(preferences: Preferences): PreferencesDraft {
  return {
    ...preferences,
    generation: {
      temperature: String(preferences.generation.temperature),
      maxTokens: String(preferences.generation.maxTokens),
      systemPrompt: preferences.generation.systemPrompt,
    },
  };
}
export function validatePreferenceDraft(
  draft: PreferencesDraft,
  targets: ChatTarget[],
):
  | { ok: true; preferences: Preferences }
  | { ok: false; errors: PreferenceErrors } {
  const errors: PreferenceErrors = {};
  const workspaceName = draft.workspaceName.trim();
  if (!workspaceName || workspaceName.length > 60)
    errors.workspaceName = "نام فضای کاری باید بین ۱ تا ۶۰ نویسه باشد.";
  if (
    draft.defaultTargetId &&
    !targets.some(
      (target) =>
        target.id === draft.defaultTargetId && target.status === "available",
    )
  )
    errors.defaultTargetId =
      "یک مدل یا کامبوی در دسترس را انتخاب کنید، یا انتخاب خودکار را بگذارید.";
  const temperature = Number(draft.generation.temperature);
  const maxTokens = Number(draft.generation.maxTokens);
  if (
    !draft.generation.temperature.trim() ||
    !Number.isFinite(temperature) ||
    temperature < 0 ||
    temperature > 2
  )
    errors.temperature = "Temperature باید عددی بین ۰ و ۲ باشد.";
  if (
    !draft.generation.maxTokens.trim() ||
    !Number.isInteger(maxTokens) ||
    maxTokens < 64 ||
    maxTokens > 8192
  )
    errors.maxTokens = "سقف توکن باید عدد صحیحی بین ۶۴ و ۸۱۹۲ باشد.";
  if (draft.generation.systemPrompt.length > 4000)
    errors.systemPrompt = "پرامپت سیستمی حداکثر ۴۰۰۰ نویسه است.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    preferences: {
      ...draft,
      workspaceName,
      generation: {
        temperature,
        maxTokens,
        systemPrompt: draft.generation.systemPrompt,
      },
    },
  };
}
