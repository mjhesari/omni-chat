import type { Metadata } from "next";
import { ObservabilityPage } from "@/features/observability/observability-page";

export const metadata: Metadata = { title: "گزارش درخواست‌ها" };
export default function LogsRoute() {
  return <ObservabilityPage mode="logs" />;
}
