"use client";
import { useCallback } from "react";
import { useI18n } from "@/lib/i18n";
export function useAgentError() {
  const { t } = useI18n();
  return useCallback((error: unknown) => {
    const code =
      error && typeof error === "object" && "code" in error ? error.code : "";
    if (code === "runtime_outdated")
      return t(
        "عامل محلی هنوز نسخهٔ قدیمی را اجرا می‌کند. سرور OmniDesk را دوباره راه‌اندازی کن و پروژه را از پروژه‌های اخیر باز کن.",
        "The local agent is still running an older version. Restart the OmniDesk server and reopen the project from recent projects.",
      );
    if (code === "target_unavailable")
      return t(
        "مدل یا کامبوی انتخاب‌شده دیگر در فهرست این اتصال نیست. فهرست را تازه‌سازی و دوباره انتخاب کن.",
        "The selected model or combo is no longer available on this connection. Refresh the inventory and select it again.",
      );
    if (code === "connection_not_ready")
      return t(
        "اتصال مدل این پروژه آماده نیست. اتصال ذخیره‌شده را همگام‌سازی کن و دوباره پیام را بفرست.",
        "This project's model connection is not ready. Sync the saved connection and send again.",
      );
    if (code === "invalid_request")
      return t(
        "اطلاعات درخواست معتبر نیست؛ مسیر کامل پوشهٔ موجود، اتصال ذخیره‌شده، شناسهٔ مدل و پیام را بررسی کن.",
        "The request is invalid. Check the full path to an existing folder, saved connection, model ID and message.",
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
            "نشست اتصال پایان یافته؛ پروژه را دوباره باز کن یا عامل را متصل کن.",
            "Your session has expired. Reopen the project or reconnect the agent.",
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
