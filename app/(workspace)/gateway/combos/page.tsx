import type { Metadata } from "next";
import { CombosPage } from "@/features/combos/combos-page";

export const metadata: Metadata = { title: "کامبوها" };
export default function CombosRoute() {
  return <CombosPage />;
}
