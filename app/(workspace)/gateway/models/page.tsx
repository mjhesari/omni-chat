import { managementMode } from "@/lib/server/omniroute";
import { LiveCatalogPage } from "@/features/management/live-catalog-page";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ModelsPage } from "@/features/catalog/models-page";
import { CatalogState } from "@/features/catalog/catalog-common";

export const metadata: Metadata = { title: "مدل‌ها" };
export default function ModelsRoute() {
  if (managementMode() === "gateway")
    return <LiveCatalogPage section="models" />;
  return (
    <Suspense fallback={<CatalogState status="loading" />}>
      <ModelsPage />
    </Suspense>
  );
}
