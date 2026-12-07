import type { Metadata } from "next";
import { ProvidersPage } from "@/features/catalog/providers-page";

export const metadata: Metadata = { title: "ارائه‌دهندگان" };
export default function ProvidersRoute() {
  return <ProvidersPage />;
}
