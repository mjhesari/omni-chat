"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { Check, Info, RotateCcw, Save, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useChat } from "@/features/chat/chat-provider";
import { usePreferences } from "./preferences-provider";
import { SettingsNav } from "./settings-nav";

type Section = "general" | "appearance" | "capabilities";
function Card({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="settings-card">
      <h2>{title}</h2>
      <p className="settings-card-description">{description}</p>
      {children}
    </section>
  );
}

function GeneralFields() {
  const { draft, changeDraft, errors } = usePreferences();
  const { targets, catalogStatus, combosReady, mode } = useChat();
  const choicesReady = catalogStatus === "ready" && combosReady;
  const selectedMissing =
    choicesReady &&
    draft.defaultTargetId &&
    !targets.some((target) => target.id === draft.defaultTargetId);
  const generation = draft.generation;
  function updateGeneration(key: keyof typeof generation, value: string) {
    changeDraft({ ...draft, generation: { ...generation, [key]: value } });
  }
  return (
    <>
      <Card
        title="فضای کاری"
        description="نام این میز کار در نوار کناری نمایش داده می‌شود. تنظیمات فقط به همین مرورگر تعلق دارند."
      >
        <label className="management-field">
          نام فضای کاری
          <input
            autoComplete="off"
            maxLength={60}
            value={draft.workspaceName}
            onChange={(event) =>
              changeDraft({ ...draft, workspaceName: event.target.value })
            }
            aria-invalid={!!errors.workspaceName}
            aria-describedby={
              errors.workspaceName ? "preference-name-error" : undefined
            }
          />
        </label>
        {errors.workspaceName && (
          <p className="inline-error" id="preference-name-error">
            {errors.workspaceName}
          </p>
        )}
        <label className="management-field">
          زبان رابط
          <select
            value={draft.language}
            aria-label="زبان رابط"
            disabled
            aria-describedby="language-hint"
          >
            <option value="fa">فارسی · راست‌به‌چپ</option>
          </select>
        </label>
        <p className="field-hint" id="language-hint">
          در نسخهٔ فعلی فقط رابط فارسی ارائه شده است.
        </p>
      </Card>
      <Card
        title="پیش‌فرض گفتگوهای جدید"
        description="پس از ذخیره، گفتگوهای جدید این مقادیر را می‌گیرند. گفتگوهای قبلی، پیش‌نویس‌ها و پاسخ در حال تولید تغییر نمی‌کنند؛ جزئیات هر گفتگو تنظیمات مستقل دارد."
      >
        <label className="management-field">
          مدل یا کامبوی پیش‌فرض
          <select
            value={draft.defaultTargetId}
            aria-label="مدل یا کامبوی پیش‌فرض"
            disabled={!choicesReady}
            onChange={(event) =>
              changeDraft({ ...draft, defaultTargetId: event.target.value })
            }
            aria-invalid={!!errors.defaultTargetId}
            aria-describedby="default-target-hint"
          >
            <option value="">
              {mode === "gateway"
                ? "انتخاب خودکار · اولین هدف درگاه"
                : "انتخاب خودکار · Sonnet Demo (Mock)"}
            </option>
            {!choicesReady && draft.defaultTargetId && (
              <option value={draft.defaultTargetId}>در حال آماده‌سازی…</option>
            )}
            {selectedMissing && (
              <option value={draft.defaultTargetId} disabled>
                {draft.defaultTargetId} · در فهرست نیست
              </option>
            )}
            {targets.map((target) => (
              <option
                key={target.id}
                value={target.id}
                disabled={target.status !== "available"}
              >
                {target.name} · {target.kind === "combo" ? "کامبو" : "مدل"}
                {target.status !== "available" ? " · غیرقابل انتخاب" : ""}
              </option>
            ))}
          </select>
        </label>
        <p className="field-hint" id="default-target-hint">
          {choicesReady
            ? "هدف ناموجود یا خارج از دسترس برای گفتگوی جدید با Sonnet Demo جایگزین می‌شود؛ این انتخاب UI است و مسیریابی واقعی انجام نمی‌دهد."
            : "در حال آماده‌سازی هدف‌های نمونه…"}
        </p>
        {errors.defaultTargetId && (
          <p className="inline-error">{errors.defaultTargetId}</p>
        )}
        <div className="settings-parameter-grid">
          <label className="management-field">
            Temperature
            <input
              type="number"
              min="0"
              aria-label="Temperature"
              max="2"
              step="any"
              dir="ltr"
              value={generation.temperature}
              onChange={(event) =>
                updateGeneration("temperature", event.target.value)
              }
              aria-invalid={!!errors.temperature}
              aria-describedby="preference-temperature-hint"
            />
            <small id="preference-temperature-hint">۰ تا ۲</small>
            {errors.temperature && (
              <span className="inline-error">{errors.temperature}</span>
            )}
          </label>
          <label className="management-field">
            سقف توکن
            <input
              type="number"
              min="64"
              aria-label="سقف توکن"
              max="8192"
              step="1"
              dir="ltr"
              value={generation.maxTokens}
              onChange={(event) =>
                updateGeneration("maxTokens", event.target.value)
              }
              aria-invalid={!!errors.maxTokens}
              aria-describedby="preference-tokens-hint"
            />
            <small id="preference-tokens-hint">عدد صحیح بین ۶۴ و ۸۱۹۲</small>
            {errors.maxTokens && (
              <span className="inline-error">{errors.maxTokens}</span>
            )}
          </label>
        </div>
        <label className="management-field">
          پرامپت سیستمی پیش‌فرض
          <textarea
            rows={5}
            dir="auto"
            maxLength={4000}
            value={generation.systemPrompt}
            onChange={(event) =>
              updateGeneration("systemPrompt", event.target.value)
            }
            aria-invalid={!!errors.systemPrompt}
            aria-describedby="preference-prompt-hint"
          />
        </label>
        <p className="field-hint" id="preference-prompt-hint">
          حداکثر ۴۰۰۰ نویسه. این متن در مرورگر ذخیره می‌شود؛ محل نگهداری کلید یا
          رمز نیست.{" "}
          {mode === "gateway"
            ? "پارامترها در چت واقعی همراه پیام ارسال می‌شوند."
            : "پارامترها پاسخ از پیش آمادهٔ Mock را تغییر نمی‌دهند."}
        </p>
        {errors.systemPrompt && (
          <p className="inline-error">{errors.systemPrompt}</p>
        )}
      </Card>
    </>
  );
}

function AppearanceFields() {
  const { draft, changeDraft } = usePreferences();
  return (
    <>
      <Card
        title="نمایش و خوانایی"
        description="تنظیمات ذخیره‌شده در همهٔ صفحات همین فضای کاری اعمال می‌شوند؛ پیش‌نویس فرم ظاهر فعلی را تغییر نمی‌دهد."
      >
        <label className="management-field">
          پوسته
          <select
            value={draft.theme}
            aria-label="پوسته"
            disabled
            aria-describedby="theme-hint"
          >
            <option value="dark">تیره</option>
          </select>
        </label>
        <p className="field-hint" id="theme-hint">
          طبق طراحی نسخهٔ فعلی، پوستهٔ تیره ارائه شده است. پوستهٔ روشن هنوز
          پیاده‌سازی نشده است.
        </p>
        <label className="management-field">
          اندازهٔ متن
          <select
            value={draft.textSize}
            aria-label="اندازهٔ متن"
            onChange={(event) =>
              changeDraft({
                ...draft,
                textSize: event.target.value as typeof draft.textSize,
              })
            }
          >
            <option value="standard">استاندارد</option>
            <option value="large">درشت</option>
          </select>
        </label>
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={draft.reduceMotion}
            aria-label="کاهش حرکت‌ها"
            onChange={(event) =>
              changeDraft({ ...draft, reduceMotion: event.target.checked })
            }
          />
          <span>
            <strong>کاهش حرکت‌ها</strong>
            <small>
              پویانمایی و پیمایش نرم غیرفعال می‌شوند. در حالت عادی هم ترجیح کاهش
              حرکت سیستم رعایت می‌شود.
            </small>
          </span>
        </label>
      </Card>
      <div
        className={`settings-reading-sample ${draft.textSize === "large" ? "is-large" : ""}`}
      >
        <p className="eyebrow">پیش‌نمایش اندازهٔ متن</p>
        <p>فضای کاری شما، برای یک ایده یا یک گفتگوی تازه.</p>
        <small>
          این کادر پیش‌نمایش است؛ اعمال در کل برنامه پس از ذخیره انجام می‌شود.
        </small>
      </div>
    </>
  );
}

function CapabilityFields() {
  const { draft, changeDraft } = usePreferences();
  const { targets, catalogStatus, retryCatalog } = useChat();
  return (
    <>
      <Card
        title="نمایش قابلیت‌ها"
        description="این کنترل‌ها فقط نمایش رابط را تغییر می‌دهند؛ به مدل یا Gateway قابلیت تازه‌ای اضافه نمی‌کنند."
      >
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={draft.showModelCapabilities}
            aria-label="نمایش برچسب قابلیت روی کارت مدل‌ها"
            onChange={(event) =>
              changeDraft({
                ...draft,
                showModelCapabilities: event.target.checked,
              })
            }
          />
          <span>
            <strong>نمایش برچسب قابلیت روی کارت مدل‌ها</strong>
            <small>
              جزئیات، مقایسه و فیلتر قابلیت‌ها همیشه در دسترس می‌مانند.
            </small>
          </span>
        </label>
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={draft.showMockAttachments}
            aria-label="نمایش کنترل پیوست نمایشی در چت"
            onChange={(event) =>
              changeDraft({
                ...draft,
                showMockAttachments: event.target.checked,
              })
            }
          />
          <span>
            <strong>نمایش کنترل پیوست نمایشی در چت</strong>
            <small>
              فقط نام و حجم فایل؛ خواندن، آپلود یا پشتیبانی واقعی فایل انجام
              نمی‌شود. پیوست‌های قبلی همچنان قابل حذف‌اند.
            </small>
          </span>
        </label>
      </Card>
      <Card
        title="قابلیت‌های اعلام‌شدهٔ نمونه"
        description="فهرست فقط‌خواندنی Mock؛ نبود داده به معنای تأیید یا رد پشتیبانی نیست. ابزار، تصویر، صدا و فایل واقعی هنوز تأیید نشده‌اند."
      >
        {catalogStatus === "loading" ? (
          <p role="status">در حال خواندن فهرست نمونه…</p>
        ) : catalogStatus === "error" ? (
          <div>
            <p role="alert">فهرست نمونه آماده نشد.</p>
            <button
              type="button"
              className="secondary-button"
              onClick={retryCatalog}
            >
              تلاش دوباره
            </button>
          </div>
        ) : (
          <ul className="settings-capability-list">
            {targets
              .filter((target) => target.kind === "model")
              .map((target) => (
                <li key={target.id}>
                  <strong dir="auto">{target.name}</strong>
                  <span>
                    {target.capabilities.length
                      ? target.capabilities.join("، ")
                      : "نامشخص"}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export function PreferencesPage({ section }: { section: Section }) {
  const { ready, dirty, errors, feedback, draft, cancel, save, resetDraft } =
    usePreferences();
  const { targets, catalogStatus, combosReady } = useChat();
  const resetDialog = useRef<HTMLDialogElement>(null);
  const titles = {
    general: "تنظیمات فضای کاری",
    appearance: "ظاهر و دسترس‌پذیری",
    capabilities: "نمایش قابلیت‌ها",
  };
  return (
    <div className="collection-page settings-page">
      <div className="collection-inner">
        <header className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              SETTINGS / {section.toUpperCase()}
            </p>
            <h1>{titles[section]}</h1>
            <p>یک میز کار، با ترجیحات شما.</p>
          </div>
          <span className="sample-tag">ذخیرهٔ محلی</span>
        </header>
        <SettingsNav />
        {!ready ? (
          <div className="collection-loading" role="status">
            در حال خواندن ترجیحات…
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              save(targets);
            }}
          >
            <div className="settings-toolbar">
              <p role="status">
                {dirty ? "تغییرات ذخیره نشده‌اند" : "ترجیحات اعمال‌شده"}
              </p>
              <div>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={!dirty}
                  onClick={cancel}
                >
                  لغو تغییرات
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={!dirty || catalogStatus !== "ready" || !combosReady}
                >
                  <Save size={16} aria-hidden="true" />
                  ذخیرهٔ ترجیحات
                </button>
              </div>
            </div>
            <p className="settings-scope">
              <Info size={15} aria-hidden="true" />
              ذخیره و لغو شامل همهٔ بخش‌های ترجیحات است. پیش‌نویس با جابه‌جایی
              بین صفحات حفظ می‌شود؛ اتصال جداگانه ذخیره می‌شود.
            </p>
            {Object.keys(errors).length > 0 && (
              <div className="settings-validation" role="alert">
                <strong>ترجیحات ذخیره نشد.</strong>
                <ul>
                  {Object.entries(errors).map(([key, message]) => (
                    <li key={key}>{message}</li>
                  ))}
                </ul>
                {section !== "general" && (
                  <Link href="/settings">بررسی عمومی و پیش‌فرض‌ها</Link>
                )}
              </div>
            )}
            {feedback && (
              <p className="settings-feedback" role="status">
                <Check size={16} aria-hidden="true" />
                {feedback}
              </p>
            )}
            <div className="settings-fields" key={section}>
              {section === "general" ? (
                <GeneralFields />
              ) : section === "appearance" ? (
                <AppearanceFields />
              ) : (
                <CapabilityFields />
              )}
            </div>
            <div className="settings-reset">
              <div>
                <h2>بازگردانی ترجیحات</h2>
                <p>
                  نام، ظاهر، پیش‌فرض گفتگو و نمایش قابلیت‌ها را به حالت اولیه
                  برگردانید.
                </p>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={() => resetDialog.current?.showModal()}
              >
                <RotateCcw size={16} aria-hidden="true" />
                بازگردانی پیش‌فرض‌ها
              </button>
            </div>
            {draft.defaultTargetId &&
              !targets.some(
                (target) =>
                  target.id === draft.defaultTargetId &&
                  target.status === "available",
              ) && (
                <p className="field-hint">
                  هدف پیش‌فرض فعلی در دسترس نیست. در بخش عمومی آن را بررسی کنید.
                </p>
              )}
          </form>
        )}
        <Modal
          dialogRef={resetDialog}
          labelledBy="reset-preferences-title"
          className="management-dialog settings-reset-dialog"
        >
          <div className="picker-heading">
            <h2 id="reset-preferences-title">بازگردانی ترجیحات؟</h2>
            <button
              type="button"
              className="icon-button"
              aria-label="بستن بازگردانی"
              onClick={() => resetDialog.current?.close()}
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <p>
            پیش‌نویس همهٔ ترجیحات به حالت اولیه برمی‌گردد. برای اعمال، پس از آن
            «ذخیرهٔ ترجیحات» را بزنید. گفتگوها، پرامپت‌ها و تنظیمات اتصال حفظ
            می‌شوند.
          </p>
          <div className="dialog-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => resetDialog.current?.close()}
            >
              انصراف
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={() => {
                resetDraft();
                resetDialog.current?.close();
              }}
            >
              بازگردانی پیش‌نویس
            </button>
          </div>
        </Modal>
      </div>
    </div>
  );
}
