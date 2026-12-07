import type { Metadata } from "next";
import { GatewayOverviewPage } from "@/features/gateway/gateway-overview";

export const metadata: Metadata = { title: "نمای کلی Gateway" };
export default function GatewayRoute() {
  return <GatewayOverviewPage />;
}
