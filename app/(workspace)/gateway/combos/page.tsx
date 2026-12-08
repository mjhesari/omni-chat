import { managementMode } from "@/lib/server/omniroute";
import { LiveCatalogPage } from "@/features/management/live-catalog-page";
import type { Metadata } from "next";
import { CombosPage } from "@/features/combos/combos-page";

export const metadata: Metadata = { title: "کامبوها" };
export default function CombosRoute() {
  if (managementMode() === "gateway")
    return <LiveCatalogPage section="combos" />;
  return <CombosPage />;
}
