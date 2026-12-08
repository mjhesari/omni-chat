"use client";
import { useI18n } from "@/lib/i18n";
export function useAgentError() {
  const { t } = useI18n();
  return (error: unknown) => {
    const code =
      error && typeof error === "object" && "code" in error ? error.code : "";
    return code === "forbidden"
      ? t(
          "دسترسی به این مسیر یا نشست مجاز نیست.",
          "This path or session is not authorized.",
        )
      : code === "unauthorized"
        ? t(
            "نشست اتصال پایان یافته؛ دوباره جفت‌سازی کنید.",
            "Your session has expired. Pair again.",
          )
        : code === "busy"
          ? t("یک بررسی دیگر در حال اجراست.", "Another inspection is running.")
          : code === "limit_exceeded"
            ? t(
                "اندازهٔ درخواست یا پروژه از سقف این بررسی بیشتر است.",
                "This request or project exceeds the inspection limit.",
              )
            : t(
                "اتصال محلی در دسترس نیست. Runtime را بررسی و دوباره تلاش کنید.",
                "Local connection unavailable. Check the runtime and try again.",
              );
  };
}
