import type {
  ComboPreviewScenario,
  ComboPreviewStep,
  ComboRecord,
} from "@/lib/types/combo";

/** Educational UI preview only. These steps are not gateway events or request traces. */
export async function previewComboRoute(
  combo: ComboRecord,
  scenario: ComboPreviewScenario,
  signal: AbortSignal,
): Promise<ComboPreviewStep[]> {
  if (
    !combo.modelRefs?.length ||
    !["fallback", "priority", "round-robin"].includes(combo.strategy ?? "")
  )
    throw new Error("برای این کامبو مسیر نمونه‌ای تعریف نشده است.");
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, 650);
    function abort() {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    signal.addEventListener("abort", abort, { once: true });
  });
  signal.throwIfAborted();
  // This deterministic outcome is authored example data, not inferred from health or a request.
  const fallback =
    combo.strategy === "fallback" &&
    scenario === "fallback" &&
    combo.modelRefs.length > 1;
  return combo.modelRefs.map((modelId, index) => ({
    modelId,
    result: fallback
      ? index === 0
        ? "failed"
        : index === 1
          ? "succeeded"
          : "skipped"
      : index === 0
        ? "succeeded"
        : "skipped",
  }));
}
