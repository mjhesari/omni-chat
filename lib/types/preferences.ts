import type { GenerationParameters } from "./chat";

/** Browser UI preferences, independent of any Gateway API schema. */
export interface Preferences {
  workspaceName: string;
  language: "fa" | "en";
  theme: "dark";
  defaultTargetId: string;
  generation: GenerationParameters;
  textSize: "standard" | "large";
  reduceMotion: boolean;
  showModelCapabilities: boolean;
  showMockAttachments: boolean;
}
export interface PreferencesDraft extends Omit<Preferences, "generation"> {
  generation: { temperature: string; maxTokens: string; systemPrompt: string };
}
export type PreferenceErrors = Partial<
  Record<
    | "workspaceName"
    | "defaultTargetId"
    | "temperature"
    | "maxTokens"
    | "systemPrompt"
    | "form",
    string
  >
>;
