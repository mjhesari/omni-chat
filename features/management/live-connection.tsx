"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CircleCheck,
  KeyRound,
  LoaderCircle,
  Network,
  PlugZap,
  RotateCcw,
  Save,
  ShieldCheck,
  Unplug,
} from "lucide-react";
import {
  connectionAdapter,
  type ConnectionDraft,
  type ConnectionTest,
  type ConnectionView,
} from "@/lib/adapters/connection";
import { useI18n } from "@/lib/i18n";
import { useChat } from "@/features/chat/chat-provider";
import { SettingsNav } from "@/features/settings/settings-nav";
const draftOf = (value: ConnectionView): ConnectionDraft => ({
  revision: value.revision,
  name: value.name,
  baseUrl: value.baseUrl,
  apiKey: "",
  managementKey: "",
  clearManagementKey: false,
  mode: value.mode,
  managementEnabled: value.managementEnabled,
});
export function LiveConnectionPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { streaming } = useChat();
  const [saved, setSaved] = useState<ConnectionView | null>(null);
  const [draft, setDraft] = useState<ConnectionDraft | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<"save" | "test" | "load" | "">("load");
  const [test, setTest] = useState<ConnectionTest | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const request = new AbortController();
    controller.current = request;
    connectionAdapter
      .read(request.signal)
      .then((value) => {
        if (!request.signal.aborted) {
          setSaved(value);
          setDraft(draftOf(value));
          setBusy("");
        }
      })
      .catch((reason: unknown) => {
        if (!request.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "دریافت تنظیمات ناموفق بود.",
          );
          setBusy("");
        }
      });
    return () => controller.current?.abort();
  }, []);
  function change(next: Partial<ConnectionDraft>) {
    if (draft) setDraft({ ...draft, ...next });
    setTest(null);
    setFeedback("");
    setError("");
  }
  async function submit(event: FormEvent, action: "save" | "test") {
    event.preventDefault();
    if (!draft || busy || streaming) return;
    setError("");
    setFeedback("");
    setBusy(action);
    const request = new AbortController();
    controller.current = request;
    try {
      let url: URL;
      try {
        url = new URL(draft.baseUrl);
      } catch {
        throw new Error(
          t(
            "نشانی پایهٔ معتبر http یا https، بدون رمز، مسیر اضافی یا پارامتر وارد کنید.",
            "Enter an HTTP(S) base URL without credentials, extra paths or query parameters.",
          ),
        );
      }
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        !["/", "/v1", "/v1/"].includes(url.pathname)
      )
        throw new Error(
          t(
            "نشانی پایهٔ معتبر http یا https، بدون رمز، مسیر اضافی یا پارامتر وارد کنید.",
            "Enter an HTTP(S) base URL without credentials, extra paths or query parameters.",
          ),
        );
      if (
        saved &&
        url.origin !== saved.baseUrl.replace(/\/$/, "") &&
        draft.mode === "gateway" &&
        !draft.apiKey.trim()
      )
        throw new Error(
          t(
            "برای نشانی جدید، کلید چت را دوباره وارد کنید.",
            "Enter a chat key again when changing the gateway address.",
          ),
        );
      if (action === "test")
        setTest(await connectionAdapter.test(draft, request.signal));
      else {
        const value = await connectionAdapter.save(draft, request.signal);
        setSaved(value);
        setDraft(draftOf(value));
        setTest(null);
        setFeedback(
          t(
            "اتصال ذخیره و در برنامه اعمال شد.",
            "Connection saved and applied.",
          ),
        );
        router.refresh();
      }
    } catch (reason) {
      if (!request.signal.aborted)
        setError(
          reason instanceof Error
            ? reason.message
            : t("ذخیرهٔ اتصال ناموفق بود.", "Could not save the connection."),
        );
    } finally {
      if (!request.signal.aborted) setBusy("");
    }
  }
  return (
    <div className="collection-page settings-page connection-settings">
      <div className="collection-inner settings-inner">
        <header className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              WORKSPACE / CONNECTION
            </p>
            <h1>{t("تنظیم اتصال", "Connection")}</h1>
            <p>
              {t(
                "درگاه خود را وصل کنید و همه‌چیز را از همین‌جا مدیریت کنید.",
                "Connect your gateway and manage everything here.",
              )}
            </p>
          </div>
          <span className="connection-security">
            <ShieldCheck size={16} aria-hidden="true" />
            {t("کلیدها فقط سمت سرور", "Server-side credentials")}
          </span>
        </header>
        <SettingsNav />
        {busy === "load" && (
          <p role="status">{t("در حال بارگذاری…", "Loading…")}</p>
        )}
        {draft && saved && (
          <form
            noValidate
            onSubmit={(event) => void submit(event, "save")}
            className="connection-form"
          >
            <section className="connection-summary">
              <span className="connection-summary-icon">
                <Network size={25} aria-hidden="true" />
              </span>
              <div>
                <strong>{saved.name}</strong>
                <p dir="ltr">{saved.baseUrl}</p>
              </div>
              <span
                className={`catalog-status catalog-status-${saved.hasApiKey ? "ready" : "unknown"}`}
              >
                <CircleCheck size={14} aria-hidden="true" />
                {saved.hasApiKey
                  ? t("پیکربندی شده", "Configured")
                  : t("نیازمند تنظیم", "Setup required")}
              </span>
            </section>
            <section className="settings-card">
              <div className="settings-card-heading">
                <PlugZap size={20} aria-hidden="true" />
                <div>
                  <h2>{t("درگاه OmniRoute", "OmniRoute gateway")}</h2>
                  <p>
                    {t(
                      "نشانی و نام اتصال را تنظیم کنید.",
                      "Set the address and name for this connection.",
                    )}
                  </p>
                </div>
              </div>
              <div className="connection-field-grid">
                <label className="management-field">
                  {t("نام اتصال", "Connection name")}
                  <input
                    value={draft.name}
                    onChange={(e) => change({ name: e.target.value })}
                    required
                    maxLength={60}
                    autoComplete="off"
                  />
                </label>
                <label className="management-field">
                  {t("نشانی پایهٔ درگاه", "Gateway base URL")}
                  <input
                    type="url"
                    value={draft.baseUrl}
                    dir="ltr"
                    onChange={(e) => change({ baseUrl: e.target.value })}
                    required
                    maxLength={2000}
                    placeholder="http://127.0.0.1:20128"
                    autoComplete="off"
                  />
                </label>
              </div>
              <label className="management-field">
                {t("حالت برنامه", "Workspace mode")}
                <select
                  aria-label={t("حالت برنامه", "Workspace mode")}
                  value={draft.mode}
                  onChange={(e) =>
                    change({ mode: e.target.value as "gateway" | "mock" })
                  }
                >
                  <option value="gateway">
                    {t("درگاه واقعی", "Live gateway")}
                  </option>
                  <option value="mock">
                    {t("دادهٔ نمونه · Mock", "Demo data · Mock")}
                  </option>
                </select>
              </label>
            </section>
            <section className="settings-card">
              <div className="settings-card-heading">
                <KeyRound size={20} aria-hidden="true" />
                <div>
                  <h2>{t("کلیدهای دسترسی", "Access keys")}</h2>
                  <p>
                    {t(
                      "کلیدها در این مرورگر ذخیره نمی‌شوند و پس از ذخیره دوباره نمایش داده نمی‌شوند.",
                      "Keys are never stored in this browser or returned after saving.",
                    )}
                  </p>
                </div>
              </div>
              <label className="management-field">
                {t("کلید چت", "Chat API key")}
                <input
                  type="password"
                  value={draft.apiKey}
                  onChange={(e) => change({ apiKey: e.target.value })}
                  dir="ltr"
                  autoComplete="new-password"
                  spellCheck={false}
                  maxLength={4000}
                  placeholder={
                    saved.hasApiKey
                      ? t(
                          "ذخیره شده؛ برای حفظ کلید خالی بگذارید",
                          "Saved; leave blank to keep",
                        )
                      : "sk-…"
                  }
                  required={draft.mode === "gateway" && !saved.hasApiKey}
                />
              </label>
              <label className="connection-checkbox">
                <input
                  type="checkbox"
                  checked={draft.managementEnabled}
                  onChange={(e) =>
                    change({ managementEnabled: e.target.checked })
                  }
                  disabled={draft.mode === "mock"}
                />
                <span>
                  <strong>
                    {t(
                      "فعال‌سازی مدیریت و گزارش‌ها",
                      "Enable management and reports",
                    )}
                  </strong>
                  <small>
                    {t(
                      "کلید این بخش باید دسترسی manage یا admin داشته باشد.",
                      "This key needs manage or admin scope.",
                    )}
                  </small>
                </span>
              </label>
              {draft.managementEnabled && (
                <>
                  <label className="management-field">
                    {t(
                      "کلید مدیریت جداگانه (اختیاری)",
                      "Separate management key (optional)",
                    )}
                    <input
                      type="password"
                      value={draft.managementKey}
                      onChange={(e) =>
                        change({
                          managementKey: e.target.value,
                          clearManagementKey: false,
                        })
                      }
                      dir="ltr"
                      autoComplete="new-password"
                      spellCheck={false}
                      maxLength={4000}
                      placeholder={
                        saved.hasManagementKey
                          ? t(
                              "ذخیره شده؛ برای حفظ کلید خالی بگذارید",
                              "Saved; leave blank to keep",
                            )
                          : t("استفاده از کلید چت", "Use the chat key")
                      }
                    />
                  </label>
                  {saved.hasManagementKey && (
                    <label className="connection-checkbox">
                      <input
                        type="checkbox"
                        checked={draft.clearManagementKey}
                        onChange={(e) =>
                          change({
                            clearManagementKey: e.target.checked,
                            managementKey: "",
                          })
                        }
                      />
                      {t(
                        "حذف کلید مدیریت جداگانه و استفاده از کلید چت",
                        "Remove the separate management key and use the chat key",
                      )}
                    </label>
                  )}
                </>
              )}
            </section>
            {test && (
              <section
                className="connection-test-results"
                aria-label={t("نتیجهٔ بررسی اتصال", "Connection test results")}
              >
                {[
                  {
                    label: t("چت و مدل‌ها", "Chat and models"),
                    result: test.chat,
                  },
                  {
                    label: t("مدیریت و گزارش‌ها", "Management and reports"),
                    result: test.management,
                  },
                ].map(
                  ({ label, result }) =>
                    result && (
                      <div
                        key={label}
                        className={`connection-test-item ${result.ok ? "is-success" : "is-error"}`}
                      >
                        <span>
                          {result.ok ? (
                            <Check size={18} aria-hidden="true" />
                          ) : (
                            <Unplug size={18} aria-hidden="true" />
                          )}
                          {label}
                        </span>
                        <strong>
                          {result.ok
                            ? t("دسترسی تأیید شد", "Access verified")
                            : result.status === 403
                              ? t(
                                  "مجوز مدیریت لازم است",
                                  "Management permission required",
                                )
                              : result.status === 401
                                ? t("کلید معتبر نیست", "Invalid key")
                                : t("در دسترس نیست", "Unavailable")}
                        </strong>
                      </div>
                    ),
                )}
              </section>
            )}
            {error && (
              <p className="inline-error" role="alert">
                {t(error)}
              </p>
            )}
            {feedback && (
              <p className="combo-save-feedback" role="status">
                {feedback}
              </p>
            )}
            {streaming && (
              <p className="field-hint">
                {t(
                  "ابتدا پاسخ جاری را متوقف کنید.",
                  "Stop the current response first.",
                )}
              </p>
            )}
            <div className="settings-actions">
              <p>
                {saved.source === "app"
                  ? t(
                      "تنظیمات در برنامه ذخیره شده‌اند.",
                      "Settings are saved in the app.",
                    )
                  : t(
                      "با ذخیره، این اتصال بدون نیاز به env در برنامه نگه داشته می‌شود.",
                      "Save to keep this connection in the app without an env file.",
                    )}
              </p>
              <div className="live-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={!!busy}
                  onClick={() => {
                    setDraft(draftOf(saved));
                    setError("");
                    setTest(null);
                    setFeedback("");
                  }}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  {t("لغو تغییرات", "Discard changes")}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={!!busy || streaming || draft.mode === "mock"}
                  onClick={(event) => void submit(event, "test")}
                >
                  {busy === "test" ? (
                    <LoaderCircle
                      className="spin"
                      size={16}
                      aria-hidden="true"
                    />
                  ) : (
                    <PlugZap size={16} aria-hidden="true" />
                  )}{" "}
                  {t("بررسی اتصال", "Test connection")}
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={!!busy || streaming}
                >
                  {busy === "save" ? (
                    <LoaderCircle
                      className="spin"
                      size={16}
                      aria-hidden="true"
                    />
                  ) : (
                    <Save size={16} aria-hidden="true" />
                  )}{" "}
                  {t("ذخیره و اعمال", "Save and apply")}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
