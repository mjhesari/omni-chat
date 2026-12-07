import type { Metadata } from "next";
import { ConversationsPage } from "@/features/conversations/conversations-page";

export const metadata: Metadata = { title: "گفتگوها" };

export default function ChatsRoute() {
  return <ConversationsPage />;
}
