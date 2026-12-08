"use client";

import { useEffect, useState } from "react";
import type {
  ComboDraft,
  ComboRecord,
  ComboSaveResult,
} from "@/lib/types/combo";
import { prototypeWorkspace } from "@/lib/adapters/prototype";
const baseCombos = prototypeWorkspace.listBaseCombos();
import {
  readLocalCombos,
  saveLocalCombos,
  validateComboDraft,
} from "@/lib/adapters/local-combos";

export function useComboWorkspace() {
  const [overrides, setOverrides] = useState<ComboRecord[]>([]);
  const [combosReady, setReady] = useState(false);
  const [combosStorageBlocked, setBlocked] = useState(false);
  const [combosStorageError, setError] = useState("");
  const combos = [
    ...baseCombos.map(
      (combo) => overrides.find((entry) => entry.id === combo.id) ?? combo,
    ),
    ...overrides.filter(
      (combo) => !baseCombos.some((entry) => entry.id === combo.id),
    ),
  ];

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        setOverrides(readLocalCombos());
      } catch {
        setBlocked(true);
        setError(
          "طرح‌های کامبو قابل خواندن نیستند. تغییرات این نشست موقت‌اند و دادهٔ قبلی بازنویسی نمی‌شود.",
        );
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function saveCombo(draft: ComboDraft, editingId?: string): ComboSaveResult {
    if (!combosReady)
      return {
        ok: false,
        errors: { form: "هنوز خواندن طرح‌های محلی تمام نشده است." },
      };
    if (editingId && !combos.some((combo) => combo.id === editingId))
      return { ok: false, errors: { form: "کامبوی مورد نظر پیدا نشد." } };
    if (
      overrides.length >= 100 &&
      !overrides.some((combo) => combo.id === editingId)
    )
      return {
        ok: false,
        errors: {
          form: "حداکثر ۱۰۰ طرح محلی در این Prototype پشتیبانی می‌شود.",
        },
      };
    const errors = validateComboDraft(draft, combos, editingId);
    if (Object.keys(errors).length) return { ok: false, errors };
    const id = editingId ?? `local/combo/${crypto.randomUUID()}`;
    const original = combos.find((combo) => combo.id === editingId);
    const saved: ComboRecord = {
      ...original,
      id,
      name: draft.name.trim(),
      description: draft.description.trim() || undefined,
      strategy: draft.strategy || undefined,
      modelRefs: [...draft.modelRefs],
      status: draft.status,
      capabilities: undefined,
      local: true,
      updatedAt: new Date().toISOString(),
      metadata: { محیط: "Mock", منبع: "Prototype محلی؛ ثبت‌نشده روی Gateway" },
    };
    const next = [...overrides.filter((combo) => combo.id !== id), saved];
    setOverrides(next);
    if (combosStorageBlocked) return { ok: true, persisted: false, id };
    try {
      saveLocalCombos(next);
      setError("");
      return { ok: true, persisted: true, id };
    } catch {
      setError(
        "ذخیرهٔ طرح کامبو در مرورگر ممکن نشد؛ تغییرات فعلاً فقط در همین نشست هستند.",
      );
      return { ok: true, persisted: false, id };
    }
  }

  function retryCombosStorage() {
    if (combosStorageBlocked) return;
    try {
      saveLocalCombos(overrides);
      setError("");
    } catch {
      setError(
        "ذخیره هنوز ممکن نیست؛ فضای مرورگر یا مجوز ذخیره‌سازی را بررسی کنید.",
      );
    }
  }
  return {
    combos,
    combosReady,
    combosStorageBlocked,
    combosStorageError,
    saveCombo,
    retryCombosStorage,
  };
}
