"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({
  text,
  label,
  disabled = false,
}: {
  text: string;
  label: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();

  const [feedback, setFeedback] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("کپی شد");
    } catch {
      setFeedback("کپی ناموفق بود؛ متن را انتخاب کنید.");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setFeedback(""), 2500);
  }

  return (
    <span className="copy-control">
      <button
        type="button"
        className="text-action"
        onClick={copy}
        disabled={disabled}
        aria-label={t(label)}
        title={t(label)}
      >
        {feedback === "کپی شد" ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
        <span>{t(label)}</span>
      </button>
      <span className="copy-feedback" role="status">
        {t(feedback)}
      </span>
    </span>
  );
}
