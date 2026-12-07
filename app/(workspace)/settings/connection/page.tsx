import type { Metadata } from "next";
import { ConnectionPage } from "@/features/gateway/connection-page";

export const metadata: Metadata = { title: "تنظیم اتصال" };
export default function ConnectionRoute() {
  return <ConnectionPage />;
}
