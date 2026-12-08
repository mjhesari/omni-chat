export type AdapterErrorCode =
  | "not_recorded"
  | "conflict"
  | "invalid_request"
  | "not_configured"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "network"
  | "timeout"
  | "invalid_response"
  | "unavailable"
  | "unsupported";
const messages: Record<AdapterErrorCode, string> = {
  not_recorded: "این رکورد ثبت نشده، حذف شده یا زمان نگهداری آن گذشته است.",
  conflict:
    "داده روی درگاه تغییر کرده است؛ تازه‌سازی کنید و تغییر را دوباره بررسی کنید.",
  invalid_request: "درخواست معتبر نیست یا اندازهٔ گفتگو از حد مجاز بیشتر است.",
  not_configured: "اتصال واقعی هنوز پیکربندی و تأیید نشده است.",
  unauthorized: "احراز هویت درگاه لازم است؛ تنظیمات اتصال را بررسی کنید.",
  forbidden: "دسترسی لازم برای این قابلیت فراهم نیست.",
  rate_limited:
    "محدودیت درخواست درگاه اعمال شده است؛ کمی بعد دوباره تلاش کنید.",
  network: "دسترسی به درگاه ممکن نشد.",
  timeout: "مهلت پاسخ درگاه به پایان رسید.",
  invalid_response: "پاسخ درگاه با قرارداد تأییدشده سازگار نیست.",
  unavailable: "این داده یا خدمت در دسترس نیست.",
  unsupported: "این قابلیت هنوز برای اتصال فعلی پشتیبانی نمی‌شود.",
};
/** UI-safe messages only. Never pass a raw upstream body, URL or credential here. */
export class AdapterError extends Error {
  readonly code: AdapterErrorCode;
  constructor(code: AdapterErrorCode) {
    super(messages[code]);
    this.name = "AdapterError";
    this.code = code;
  }
}
