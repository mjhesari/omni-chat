"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Check, Info, LockKeyhole, Network, Save } from "lucide-react";
import {
  validateGatewaySettings,
  type GatewaySettingsErrors,
} from "@/lib/adapters/local-gateway";
import { useGateway } from "./gateway-provider";
import { GatewayControls } from "./gateway-controls";
import { GatewayResult } from "./gateway-result";
import { SettingsNav } from "@/features/settings/settings-nav";

function ConnectionForm() {
  const { settings, draft, setDraft, configure, checking } = useGateway();
  const [errors, setErrors] = useState<GatewaySettingsErrors>({});
  const [feedback, setFeedback] = useState("");
  const dirty =
    draft.baseUrl !== settings.baseUrl ||
    draft.safeDisplayName !== settings.safeDisplayName;

  function save(event: FormEvent) {
    event.preventDefault();
    const result = validateGatewaySettings(draft);
    if (!result.ok) {
      setErrors(result.errors);
      setFeedback("");
      return;
    }
    const persisted = configure(result.settings);
    setDraft(result.settings);
    setErrors({});
    setFeedback(
      persisted
        ? "تنظیمات در همین مرورگر ذخیره شد؛ اتصال واقعی هنوز برقرار نشده است."
        : "تنظیمات فقط در همین نشست اعمال شد؛ ذخیرهٔ مرورگر در دسترس نیست.",
    );
  }

  return (
    <section
      className="connection-form-card"
      aria-labelledby="connection-form-title"
    >
      <div className="gateway-section-heading">
        <h2 id="connection-form-title">مشخصات اتصال</h2>
        <span className="sample-tag">محلی · Mock</span>
      </div>
      <form noValidate onSubmit={save} className="connection-form">
        <p className="field-hint">
          پیش‌نویس اتصال با جابه‌جایی صفحات حفظ می‌شود. ذخیره و لغو این فرم
          مستقل از ترجیحات عمومی است.
        </p>
        <label className="management-field">
          نام اتصال
          <input
            value={draft.safeDisplayName}
            maxLength={60}
            disabled={checking}
            onChange={(event) => {
              setDraft({ ...draft, safeDisplayName: event.target.value });
              setErrors({ ...errors, safeDisplayName: undefined });
              setFeedback("");
            }}
            aria-invalid={Boolean(errors.safeDisplayName)}
            aria-describedby={
              errors.safeDisplayName ? "connection-name-error" : undefined
            }
          />
        </label>
        {errors.safeDisplayName && (
          <p id="connection-name-error" className="inline-error" role="alert">
            {errors.safeDisplayName}
          </p>
        )}
        <label className="management-field">
          نشانی پایهٔ درگاه
          <input
            type="url"
            value={draft.baseUrl}
            maxLength={2048}
            placeholder="http://localhost:8080"
            disabled={checking}
            onChange={(event) => {
              setDraft({ ...draft, baseUrl: event.target.value });
              setErrors({ ...errors, baseUrl: undefined });
              setFeedback("");
            }}
            aria-invalid={Boolean(errors.baseUrl)}
            aria-describedby={
              errors.baseUrl
                ? "connection-url-error connection-url-hint"
                : "connection-url-hint"
            }
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        {errors.baseUrl && (
          <p id="connection-url-error" className="inline-error" role="alert">
            {errors.baseUrl}
          </p>
        )}
        <p id="connection-url-hint" className="field-hint">
          نشانی بالا فقط مثال است. نشانی و پورت صحیح را از تنظیمات نصب خود
          بردارید؛ هیچ مسیر API به آن اضافه نمی‌شود.
        </p>
        <label className="management-field">
          کلید API · نمونه
          <input
            type="password"
            value="demo-placeholder"
            readOnly
            disabled
            autoComplete="off"
            aria-describedby="connection-key-hint"
            dir="ltr"
          />
        </label>
        <p id="connection-key-hint" className="field-hint">
          <LockKeyhole size={14} aria-hidden="true" />
          فیلد نمونه غیرفعال است. کلید واقعی وارد، ارسال یا ذخیره نمی‌شود؛ تنظیم
          امن کلید در مرحلهٔ integration انجام خواهد شد.
        </p>
        <div className="dialog-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={checking || !dirty}
            onClick={() => {
              setDraft({ ...settings });
              setErrors({});
              setFeedback("");
            }}
          >
            انصراف از تغییرات
          </button>
          <button type="submit" className="primary-button" disabled={checking}>
            <Save size={16} aria-hidden="true" />
            ذخیرهٔ تنظیمات
          </button>
        </div>
        {feedback && (
          <p className="connection-save-feedback" role="status">
            <Check size={16} aria-hidden="true" />
            {feedback}
          </p>
        )}
      </form>
      <div className="connection-test-section">
        <h3>آزمایش تنظیمات ذخیره‌شده</h3>
        <p>
          این کنترل فقط رفتار رابط را شبیه‌سازی می‌کند و به نشانی واردشده
          درخواست نمی‌فرستد.
        </p>
        <GatewayControls disabled={dirty} />
        {dirty && (
          <p className="field-hint">
            برای آزمایش، ابتدا تغییرات را ذخیره یا لغو کنید.
          </p>
        )}
      </div>
    </section>
  );
}

export function ConnectionPage() {
  const { ready, storageError } = useGateway();
  return (
    <div className="collection-page gateway-page">
      <div className="collection-inner">
        <div className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              SETTINGS / CONNECTION
            </p>
            <h1>یک اتصال، برای همهٔ مدل‌ها</h1>
            <p>نشانی درگاه را آماده کنید و وضعیت‌های رابط را امتحان کنید.</p>
          </div>
          <Link href="/gateway" className="secondary-button">
            <Network size={17} aria-hidden="true" />
            نمای کلی درگاه
          </Link>
        </div>
        <SettingsNav />
        <div className="gateway-mock-notice">
          <Info size={18} aria-hidden="true" />
          <p>
            <strong>تنظیمات نمایشی · Mock</strong> ذخیرهٔ نشانی یا موفقیت آزمایش،
            اتصال واقعی ایجاد نمی‌کند. همهٔ پاسخ‌های چت همچنان آزمایشی هستند.
          </p>
        </div>
        {storageError && (
          <p className="gateway-storage-error" role="alert">
            {storageError}
          </p>
        )}
        <div className="connection-page-grid">
          {ready ? (
            <ConnectionForm />
          ) : (
            <div className="collection-loading" role="status">
              در حال خواندن تنظیمات اتصال…
            </div>
          )}
          <div className="connection-aside">
            <GatewayResult showSettingsLink={false} />
            <section className="connection-guidance">
              <h2>
                <Info size={18} aria-hidden="true" />
                پیش از اتصال واقعی
              </h2>
              <ul>
                <li>نسخهٔ نصب‌شده و endpointهای موجود باید ابتدا تأیید شوند.</li>
                <li>
                  کلید واقعی در کد مرورگر یا نشانی URL قرار نمی‌گیرد؛ روش
                  نگهداری سمت سرور در مرحلهٔ integration مشخص می‌شود.
                </li>
                <li>
                  برای درگاه محلی، نشانی باید از محیط اجرای سرور قابل دسترسی
                  باشد. دسترسی شبکه و CORS هنگام اتصال واقعی بررسی می‌شوند.
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
