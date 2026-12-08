"use client";
import { useI18n } from "@/lib/i18n";

import { useRef, useState, type KeyboardEvent } from "react";
import {
  Blocks,
  Check,
  ChevronDown,
  Cpu,
  LoaderCircle,
  Search,
  Star,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useChat } from "./chat-provider";

export function ModelPicker() {
  const { t } = useI18n();

  const {
    targets,
    target,
    active,
    selectTarget,
    streaming,
    catalogStatus,
    retryCatalog,
    storageReady,
    mode,
    catalogError,
  } = useChat();
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const filtered = targets.filter((item) =>
    `${item.name} ${item.provider} ${item.id} ${item.kind === "combo" ? "کامبو" : "مدل"}`
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );
  const groups = [
    ...new Set(
      filtered.map((item) => (item.favorite ? "علاقه‌مندی‌ها" : item.provider)),
    ),
  ];

  function navigateOptions(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    if (
      ["Home", "End"].includes(event.key) &&
      event.target instanceof HTMLInputElement
    )
      return;
    const options = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="option"]:not(:disabled)',
      ),
    );
    if (!options.length) return;
    event.preventDefault();
    const index = options.findIndex(
      (option) => option === document.activeElement,
    );
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? options.length - 1
          : index === -1
            ? event.key === "ArrowUp"
              ? options.length - 1
              : 0
            : event.key === "ArrowDown"
              ? (index + 1) % options.length
              : (index - 1 + options.length) % options.length;
    options[next].focus();
  }

  return (
    <>
      <button
        type="button"
        className="model-trigger"
        aria-label={t("انتخاب مدل یا کامبو؛ {0}", {
          "0": target?.name ?? t("در حال بارگذاری"),
        })}
        aria-haspopup="dialog"
        disabled={streaming || (!storageReady && catalogStatus !== "error")}
        onClick={() => {
          setQuery("");
          dialog.current?.showModal();
          searchInput.current?.focus();
        }}
      >
        {target?.kind === "combo" ? (
          <Blocks size={17} aria-hidden="true" />
        ) : (
          <Cpu size={17} aria-hidden="true" />
        )}
        <span dir="ltr">
          {target?.name ??
            (catalogStatus === "loading"
              ? t("در حال بارگذاری…")
              : t("انتخاب مدل"))}
        </span>
        {target?.kind === "combo" && (
          <span className="target-kind">{t("کامبو")}</span>
        )}
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <Modal
        dialogRef={dialog}
        labelledBy="model-picker-title"
        className="model-dialog"
      >
        <div onKeyDown={navigateOptions}>
          <div className="picker-heading">
            <div>
              <h2 id="model-picker-title">{t("مدل یا کامبوی شما")}</h2>
              <p>
                {mode === "gateway"
                  ? t("فهرست دریافت‌شده از OmniRoute")
                  : t("فهرست نمونه · Mock")}
              </p>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label={t("بستن انتخاب مدل")}
              onClick={() => dialog.current?.close()}
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <label className="search-field">
            <Search size={18} aria-hidden="true" />
            <input
              ref={searchInput}
              aria-label={t("جستجوی مدل یا کامبو")}
              placeholder={t("جستجوی نام یا ارائه‌دهنده…")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div
            className="picker-results"
            role={
              catalogStatus === "ready" && filtered.length > 0
                ? "listbox"
                : "region"
            }
            aria-label={
              mode === "gateway"
                ? t("مدل‌ها و کامبوهای درگاه")
                : t("مدل‌ها و کامبوهای نمونه")
            }
            aria-busy={catalogStatus === "loading"}
          >
            {catalogStatus === "loading" && (
              <div className="picker-state" role="status">
                <LoaderCircle size={21} className="spin" aria-hidden="true" />
                {mode === "gateway"
                  ? t("در حال دریافت مدل‌های درگاه…")
                  : t("در حال بارگذاری مدل‌های نمونه…")}
              </div>
            )}
            {catalogStatus === "error" && (
              <div className="picker-state">
                <p role="alert">
                  {mode === "gateway"
                    ? catalogError
                    : t("دریافت فهرست نمونه ناموفق بود.")}
                </p>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={retryCatalog}
                >
                  {t("تلاش دوباره")}
                </button>
              </div>
            )}
            {catalogStatus === "ready" && filtered.length === 0 && (
              <div className="picker-state" role="status">
                {t("مدل یا کامبویی با این عبارت پیدا نشد.")}
              </div>
            )}
            {catalogStatus === "ready" &&
              groups.map((group) => (
                <div role="group" aria-label={t(group)} key={t(group)}>
                  <p className="picker-group-label">
                    {group === "علاقه‌مندی‌ها" && (
                      <Star size={13} aria-hidden="true" />
                    )}
                    {" "}{t(group)}
                  </p>
                  {filtered
                    .filter(
                      (item) =>
                        (item.favorite ? "علاقه‌مندی‌ها" : item.provider) ===
                        group,
                    )
                    .map((item) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={active.targetId === item.id}
                        key={item.id}
                        disabled={item.status !== "available"}
                        className="target-option"
                        onClick={() => {
                          selectTarget(item.id);
                          dialog.current?.close();
                        }}
                      >
                        <span
                          className={`target-icon ${item.kind === "combo" ? "combo-icon" : ""}`}
                        >
                          {item.kind === "combo" ? (
                            <Blocks size={19} aria-hidden="true" />
                          ) : (
                            <Cpu size={19} aria-hidden="true" />
                          )}
                        </span>
                        <span className="target-option-copy">
                          <span className="target-option-name">
                            <b dir="ltr">{item.name}</b>
                            <span className="target-kind">
                              {item.kind === "combo" ? t("کامبو") : t("مدل")}
                            </span>
                          </span>
                          <span className="target-description">
                            {item.status === "unavailable"
                              ? t("خارج از دسترس · نمونه")
                              : item.status === "unknown"
                                ? t("وضعیت نامشخص · نمونه")
                                : item.description}
                          </span>
                        </span>
                        {active.targetId === item.id && (
                          <Check
                            size={18}
                            className="selected-check"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    ))}
                </div>
              ))}
          </div>
          <p className="picker-footnote">
            {mode === "gateway"
              ? t(
                  "شناسه‌ها از درگاه دریافت شده‌اند؛ فهرست‌شدن به‌تنهایی موفقیت تولید پاسخ را تضمین نمی‌کند.",
                )
              : t(
                  "این فهرست از درگاه دریافت نشده و نشان‌دهندهٔ مدل‌های واقعی شما نیست.",
                )}
          </p>
        </div>
      </Modal>
    </>
  );
}
