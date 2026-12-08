/** Internal prototype types, not an OmniRoute API contract. */
export interface ChatTarget {
  id: string;
  name: string;
  kind: "model" | "combo";
  provider: string;
  status: "available" | "unavailable" | "unknown";
  favorite?: boolean;
  description: string;
  capabilities: string[];
  strategy?: string;
  modelRefs?: string[];
}

export interface Attachment {
  id: string;
  name: string;
  size: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  status: "complete" | "streaming" | "stopped" | "error";
  targetId?: string;
  source?: "mock" | "gateway";
  attachments?: Attachment[];
  error?: string;
}

export interface GenerationParameters {
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  archived: boolean;
  titleEdited?: boolean;
  messages: ChatMessage[];
  targetId: string;
  parameters: GenerationParameters;
  draft: string;
  attachments: Attachment[];
  sample?: boolean;
}

export type MockScenario = "normal" | "error" | "empty";

export interface StreamRequest {
  target: ChatTarget;
  messages: ChatMessage[];
  parameters: GenerationParameters;
  scenario: MockScenario;
}

export interface ChatAdapter {
  listTargets(signal: AbortSignal): Promise<ChatTarget[]>;
  streamResponse(
    request: StreamRequest,
    signal: AbortSignal,
  ): AsyncIterable<string>;
}
