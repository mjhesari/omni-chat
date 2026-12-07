import type { Metadata } from "next";
import { Suspense } from "react";
import { ModelsPage } from "@/features/catalog/models-page";
import { CatalogState } from "@/features/catalog/catalog-common";

export const metadata: Metadata = { title: "مدل‌ها" };
export default function ModelsRoute() {
  return (
    <Suspense fallback={<CatalogState status="loading" />}>
      <ModelsPage />
    </Suspense>
  );
}
