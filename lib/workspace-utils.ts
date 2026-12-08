import type { Conversation } from "@/lib/types/chat";

export function normalizeSearch(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u200c]/g, "")
    .trim();
}

export function sortConversations(
  conversations: Conversation[],
): Conversation[] {
  return [...conversations].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );
}

export function formatActivity(timestamp: string, locale = "fa-IR"): string {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/New_York",
  }).format(new Date(timestamp));
}
