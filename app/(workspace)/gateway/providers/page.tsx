import { managementMode } from "@/lib/server/omniroute";
import { LiveCatalogPage } from "@/features/management/live-catalog-page";
import type { Metadata } from "next";
import { ProvidersPage } from "@/features/catalog/providers-page";

export const metadata: Metadata = { title: "ارائه‌دهندگان" };
export default function ProvidersRoute() {
  if (managementMode() === "gateway")
    return <LiveCatalogPage section="providers" />;
  return <ProvidersPage />;
}
