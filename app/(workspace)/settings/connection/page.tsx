import type { Metadata } from "next";
import { LiveConnectionPage } from "@/features/management/live-connection";
export const metadata: Metadata = { title: "OmniRoute Connection" };
export default function ConnectionRoute() {
  return <LiveConnectionPage />;
}
