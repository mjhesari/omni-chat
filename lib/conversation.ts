import type { Conversation, GenerationParameters } from "./types/chat";
import { defaultParameters } from "./generation";

/** The caller chooses the exact target; this constructor never picks a provider. */
export function createEmptyConversation(
  id: string,
  timestamp: string,
  targetId: string,
  parameters: GenerationParameters = defaultParameters,
): Conversation {
  return {
    id,
    title: "چت جدید",
    createdAt: timestamp,
    updatedAt: timestamp,
    pinned: false,
    archived: false,
    messages: [],
    targetId,
    parameters: { ...parameters },
    draft: "",
    attachments: [],
  };
}
