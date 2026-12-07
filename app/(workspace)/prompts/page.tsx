import type { Metadata } from "next";
import { PromptsPage } from "@/features/prompts/prompts-page";

export const metadata: Metadata = { title: "کتابخانه پرامپت" };

export default function PromptsRoute() {
  return <PromptsPage />;
}
