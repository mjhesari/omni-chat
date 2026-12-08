"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  defaultPreferences,
  preferenceDraft,
  validatePreferenceDraft,
} from "@/lib/preferences";
import {
  readPreferences,
  savePreferences,
} from "@/lib/adapters/local-preferences";
import type { ChatTarget } from "@/lib/types/chat";
import { useI18n } from "@/lib/i18n";
import type {
  PreferenceErrors,
  PreferencesDraft,
} from "@/lib/types/preferences";

function usePreferenceState() {
  const { language, setLanguage } = useI18n();
  const [preferences, setPreferences] = useState(() => ({
    ...defaultPreferences,
    language,
  }));
  const [draft, setDraft] = useState(() =>
    preferenceDraft({ ...defaultPreferences, language }),
  );
  const [ready, setReady] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [errors, setErrors] = useState<PreferenceErrors>({});
  const [feedback, setFeedback] = useState("");
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(preferenceDraft(preferences));
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const saved = readPreferences();
        if (saved) {
          setPreferences(saved);
          setDraft(preferenceDraft(saved));
        }
      } catch {
        setStorageBlocked(true);
        setStorageError(
          "ترجیحات ذخیره‌شده قابل خواندن نیستند. تغییرات فقط در این نشست اعمال می‌شوند و دادهٔ قبلی بازنویسی نمی‌شود.",
        );
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    setLanguage(preferences.language);
    root.dataset.textSize = preferences.textSize;
    root.dataset.motion = preferences.reduceMotion ? "reduced" : "system";
    return () => {
      delete root.dataset.textSize;
      delete root.dataset.motion;
    };
  }, [
    preferences.textSize,
    preferences.reduceMotion,
    preferences.language,
    setLanguage,
  ]);
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function changeDraft(next: PreferencesDraft) {
    setDraft(next);
    setErrors({});
    setFeedback("");
  }
  function cancel() {
    setDraft(preferenceDraft(preferences));
    setErrors({});
    setFeedback("تغییرات ذخیره‌نشده لغو شد.");
  }
  function persist(next = preferences): boolean {
    if (storageBlocked) return false;
    try {
      savePreferences(next);
      setStorageError("");
      return true;
    } catch {
      setStorageError(
        "ذخیرهٔ ترجیحات در مرورگر ممکن نشد؛ تنظیمات فعلاً فقط در همین نشست اعمال شده‌اند.",
      );
      return false;
    }
  }
  function save(targets: ChatTarget[]) {
    if (!ready) return;
    const migratingDemoDefault =
      draft.defaultTargetId === preferences.defaultTargetId &&
      draft.defaultTargetId.startsWith("mock/") &&
      !targets.some((target) => target.id === draft.defaultTargetId);
    const result = validatePreferenceDraft(
      migratingDemoDefault ? { ...draft, defaultTargetId: "" } : draft,
      targets,
    );
    if (!result.ok) {
      setErrors(result.errors);
      setFeedback("");
      return;
    }
    setPreferences(result.preferences);
    setDraft(preferenceDraft(result.preferences));
    setErrors({});
    setFeedback(
      persist(result.preferences)
        ? "ترجیحات در همین مرورگر ذخیره شد."
        : "ترجیحات فقط در این نشست اعمال شد؛ ذخیرهٔ مرورگر در دسترس نیست.",
    );
  }
  return {
    preferences,
    draft,
    ready,
    dirty,
    errors,
    feedback,
    storageError,
    storageBlocked,
    changeDraft,
    cancel,
    save,
    resetDraft: () => {
      changeDraft(preferenceDraft(defaultPreferences));
    },
    retryStorage: () => {
      if (persist())
        setFeedback(
          "ترجیحات اعمال‌شده در مرورگر ذخیره شد؛ پیش‌نویس تغییر نمی‌کند.",
        );
    },
  };
}
const PreferencesContext = createContext<ReturnType<
  typeof usePreferenceState
> | null>(null);
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const state = usePreferenceState();
  return (
    <PreferencesContext.Provider value={state}>
      {children}
    </PreferencesContext.Provider>
  );
}
export function usePreferences() {
  const state = useContext(PreferencesContext);
  if (!state) throw new Error("PreferencesProvider is required.");
  return state;
}
