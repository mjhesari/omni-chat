import { managementMode } from "@/lib/server/omniroute";
import { LiveLogsPage } from "@/features/management/live-observability";
import type { Metadata } from "next";
import { ObservabilityPage } from "@/features/observability/observability-page";

export const metadata: Metadata = { title: "گزارش درخواست‌ها" };
export default function LogsRoute() {
  if (managementMode() === "gateway") return <LiveLogsPage />;
  return <ObservabilityPage mode="logs" />;
}
