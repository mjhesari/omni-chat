import type {
  Attachment,
  ChatMessage,
  Conversation,
  GenerationParameters,
} from "@/lib/types/chat";
import type { PromptTemplate } from "@/lib/types/prompt";

export const workspaceStorageKey = "omnidesk.workspace.v1";
export interface WorkspaceSnapshot {
  version: 1;
  conversations: Conversation[];
  activeId: string;
  prompts: PromptTemplate[];
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function text(value: unknown, limit = 64000): value is string {
  return typeof value === "string" && value.length <= limit;
}
function date(value: unknown): value is string {
  return text(value, 64) && Number.isFinite(Date.parse(value));
}
function optionalBoolean(value: unknown): boolean {
  return value === undefined || typeof value === "boolean";
}
function attachment(value: unknown): value is Attachment {
  return (
    record(value) &&
    text(value.id, 200) &&
    text(value.name, 1000) &&
    typeof value.size === "number" &&
    Number.isFinite(value.size) &&
    value.size >= 0
  );
}
function parameters(value: unknown): value is GenerationParameters {
  return (
    record(value) &&
    typeof value.temperature === "number" &&
    Number.isFinite(value.temperature) &&
    value.temperature >= 0 &&
    value.temperature <= 2 &&
    typeof value.maxTokens === "number" &&
    Number.isInteger(value.maxTokens) &&
    value.maxTokens >= 64 &&
    value.maxTokens <= 8192 &&
    text(value.systemPrompt, 4000)
  );
}
function message(value: unknown): value is ChatMessage {
  return (
    record(value) &&
    text(value.id, 200) &&
    (value.role === "user" || value.role === "assistant") &&
    text(value.content) &&
    date(value.createdAt) &&
    text(value.status, 32) &&
    ["complete", "streaming", "stopped", "error"].includes(value.status) &&
    (value.targetId === undefined || text(value.targetId, 500)) &&
    (value.source === undefined ||
      value.source === "mock" ||
      value.source === "gateway") &&
    (value.error === undefined || text(value.error, 4000)) &&
    (value.attachments === undefined ||
      (Array.isArray(value.attachments) &&
        value.attachments.length <= 3 &&
        value.attachments.every(attachment)))
  );
}
function conversation(value: unknown): value is Conversation {
  return (
    record(value) &&
    text(value.id, 200) &&
    text(value.title, 80) &&
    value.title.trim().length > 0 &&
    date(value.createdAt) &&
    date(value.updatedAt) &&
    typeof value.pinned === "boolean" &&
    typeof value.archived === "boolean" &&
    optionalBoolean(value.titleEdited) &&
    optionalBoolean(value.sample) &&
    text(value.targetId, 500) &&
    text(value.draft, 12000) &&
    parameters(value.parameters) &&
    Array.isArray(value.attachments) &&
    value.attachments.length <= 3 &&
    value.attachments.every(attachment) &&
    Array.isArray(value.messages) &&
    value.messages.length <= 2000 &&
    value.messages.every(message) &&
    new Set(value.messages.map((item: ChatMessage) => item.id)).size ===
      value.messages.length
  );
}
function prompt(value: unknown): value is PromptTemplate {
  return (
    record(value) &&
    text(value.id, 200) &&
    text(value.title, 80) &&
    value.title.trim().length > 0 &&
    text(value.description, 200) &&
    text(value.content, 12000) &&
    value.content.trim().length > 0 &&
    text(value.category, 32) &&
    ["writing", "coding", "planning", "general"].includes(value.category) &&
    date(value.updatedAt) &&
    optionalBoolean(value.sample)
  );
}

export function readLocalWorkspace(
  key = workspaceStorageKey,
): WorkspaceSnapshot | null {
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  if (raw.length > 5 * 1024 * 1024)
    throw new Error("Saved workspace is too large.");
  const value: unknown = JSON.parse(raw);
  if (
    !record(value) ||
    value.version !== 1 ||
    !Array.isArray(value.conversations) ||
    value.conversations.length === 0 ||
    value.conversations.length > 1000 ||
    !value.conversations.every(conversation) ||
    new Set(value.conversations.map((item: Conversation) => item.id)).size !==
      value.conversations.length ||
    !text(value.activeId, 200) ||
    !value.conversations.some(
      (item: Conversation) => item.id === value.activeId && !item.archived,
    ) ||
    !Array.isArray(value.prompts) ||
    value.prompts.length > 1000 ||
    !value.prompts.every(prompt) ||
    new Set(value.prompts.map((item: PromptTemplate) => item.id)).size !==
      value.prompts.length
  ) {
    throw new Error("Invalid workspace snapshot.");
  }
  return {
    version: 1,
    activeId: value.activeId,
    prompts: value.prompts,
    conversations: value.conversations.map((item: Conversation) => ({
      ...item,
      messages: item.messages.map((entry) =>
        entry.status === "streaming"
          ? { ...entry, status: "stopped" as const }
          : entry,
      ),
    })),
  };
}

export function saveLocalWorkspace(
  snapshot: WorkspaceSnapshot,
  key = workspaceStorageKey,
): void {
  localStorage.setItem(key, JSON.stringify(snapshot));
}
