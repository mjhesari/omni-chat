"use client";
import { useCallback } from "react";
import { useI18n } from "@/lib/i18n";
export function useAgentError() {
  const { t } = useI18n();
  return useCallback((error: unknown) => {
    const code =
      error && typeof error === "object" && "code" in error ? error.code : "";
    if (code === "invalid_request")
      return t(
        "اطلاعات درخواست معتبر نیست؛ اتصال ذخیره‌شده، شناسهٔ مدل و پرسش را بررسی کن.",
        "The request is invalid. Check the saved connection, model ID and question.",
      );
    if (code === "model_unverified")
      return t(
        "ابزارهای این مدل تأیید نشده‌اند؛ فهرست مدل‌ها و آزمون قابلیت را بررسی کن.",
        "This model is not verified for tools. Check its public availability and tool test.",
      );
    if (code === "gateway_error")
      return t(
        "درخواست مدل در OmniRoute ناموفق بود؛ اتصال و دسترسی درگاه را بررسی کن.",
        "OmniRoute could not complete the model request. Check gateway access and connection.",
      );
    if (code === "invalid_model_response")
      return t(
        "پاسخ ابزار مدل کامل یا معتبر نبود؛ ابزارهای آن دور اجرا نشدند.",
        "The model returned an incomplete or invalid tool response. That round’s tools were not executed.",
      );
    if (code === "context_limit")
      return t(
        "متن ورودی به سقف تعیین‌شده رسید؛ پرسش را محدودتر کن.",
        "The input context reached its limit. Narrow the question.",
      );
    if (code === "conflict")
      return t(
        "پروفایل اتصال تغییر کرده یا درخواست قدیمی است؛ وضعیت را تازه‌سازی کن.",
        "The connection profile changed or the request is stale. Refresh the status.",
      );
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
  }, [t]);
}
