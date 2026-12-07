import type { Metadata } from "next";
import { ObservabilityPage } from "@/features/observability/observability-page";

export const metadata: Metadata = { title: "تحلیل مصرف" };
export default function AnalyticsRoute() {
  return <ObservabilityPage mode="analytics" />;
}
