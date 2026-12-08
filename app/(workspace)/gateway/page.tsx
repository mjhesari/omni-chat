import { managementMode } from "@/lib/server/omniroute";
import { LiveCatalogPage } from "@/features/management/live-catalog-page";
import type { Metadata } from "next";
import { GatewayOverviewPage } from "@/features/gateway/gateway-overview";

export const metadata: Metadata = { title: "نمای کلی Gateway" };
export default function GatewayRoute() {
  if (managementMode() === "gateway")
    return <LiveCatalogPage section="overview" />;
  return <GatewayOverviewPage />;
}
