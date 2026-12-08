"use client";
import { useI18n } from "@/lib/i18n";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Code2,
  FilePenLine,
  LayoutList,
  Pencil,
  Plus,
  Search,
  Shapes,
  Trash2,
} from "lucide-react";
import { useChat } from "@/features/chat/chat-provider";
import { CopyButton } from "@/components/ui/copy-button";
import { promptCategories } from "@/lib/prompt-options";
import { normalizeSearch } from "@/lib/workspace-utils";
import type { PromptCategory } from "@/lib/types/prompt";
import { PromptDialog, type PromptAction } from "./prompt-dialog";

const categoryIcons = {
  writing: FilePenLine,
  coding: Code2,
  planning: LayoutList,
  general: Shapes,
};

export function PromptsPage() {
  const { locale, t } = useI18n();

  const { prompts, startFromPrompt, storageReady } = useChat();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PromptCategory | "all">("all");
  const [action, setAction] = useState<PromptAction | null>(null);
  const router = useRouter();
  const filtered = prompts.filter(
    (prompt) =>
      (category === "all" || prompt.category === category) &&
      normalizeSearch(
        `${prompt.title} ${prompt.description} ${prompt.content}`,
      ).includes(normalizeSearch(query)),
  );

  return (
    <div className="collection-page">
      <div className="collection-inner">
        <div className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              WORKSPACE / PROMPT LIBRARY
            </p>
            <h1 id="collection-title" tabIndex={-1}>
              {t("کلمات خوب، برای دفعهٔ بعد")}
            </h1>
            <p>
              {t(
                "پرامپت‌های کاربردی‌تان را یک‌جا نگه دارید و دوباره استفاده کنید.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="primary-button"
            onClick={() => setAction({ kind: "create" })}
          >
            <Plus size={17} aria-hidden="true" />
            {t("پرامپت جدید")}
          </button>
        </div>
        <div className="collection-summary">
          <BookOpen size={17} aria-hidden="true" />
          <span>
            {prompts.length.toLocaleString(locale)}
            {" "}{t("پرامپت در کتابخانه")}
          </span>
          <span className="collection-local-tag">{t("فقط در این مرورگر")}</span>
        </div>
        <div className="collection-controls">
          <div
            className="collection-tabs category-tabs"
            role="group"
            aria-label={t("فیلتر دسته‌بندی پرامپت")}
          >
            <button
              type="button"
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
            >
              {t("همه")}
            </button>
            {Object.entries(promptCategories).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={category === key}
                onClick={() => setCategory(key as PromptCategory)}
              >
                {t(label)}
              </button>
            ))}
          </div>
          <label className="collection-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label={t("جستجوی پرامپت‌ها")}
              placeholder={t("جستجو در عنوان یا متن…")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>
        {!storageReady ? (
          <div className="collection-loading" role="status">
            {t("در حال خواندن کتابخانهٔ این مرورگر…")}
          </div>
        ) : filtered.length === 0 ? (
          <div className="collection-empty">
            <BookOpen size={30} aria-hidden="true" />
            <h2>
              {prompts.length === 0
                ? t("کتابخانه آمادهٔ ایده‌های شماست")
                : t("پرامپتی پیدا نشد")}
            </h2>
            <p>
              {prompts.length === 0
                ? t("اولین پرامپت خود را بسازید تا بعداً سریع‌تر شروع کنید.")
                : t("جستجو یا دسته‌بندی را تغییر دهید.")}
            </p>
            {prompts.length === 0 ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setAction({ kind: "create" })}
              >
                {t("ساخت اولین پرامپت")}
              </button>
            ) : (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                }}
              >
                {t("پاک کردن فیلترها")}
              </button>
            )}
          </div>
        ) : (
          <div className="prompt-grid" aria-label={t("پرامپت‌های کتابخانه")}>
            {filtered.map((prompt) => {
              const Icon = categoryIcons[prompt.category];
              return (
                <article
                  className="prompt-card"
                  key={prompt.id}
                  aria-label={prompt.title}
                >
                  <div className="prompt-card-top">
                    <span
                      className={`prompt-category-icon category-${prompt.category}`}
                    >
                      <Icon size={21} aria-hidden="true" />
                    </span>
                    <span className="prompt-category-label">
                      {t(promptCategories[prompt.category])}
                    </span>
                    {prompt.sample && (
                      <span className="sample-tag">{t("نمونه")}</span>
                    )}
                    <div className="prompt-card-actions">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t("ویرایش {0}", { "0": prompt.title })}
                        title={t("ویرایش پرامپت")}
                        onClick={() => setAction({ kind: "edit", prompt })}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button destructive-control"
                        aria-label={t("حذف پرامپت {0}", { "0": prompt.title })}
                        title={t("حذف پرامپت")}
                        onClick={() => setAction({ kind: "delete", prompt })}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <h2>{prompt.title}</h2>
                  <p className="prompt-description">
                    {prompt.description || t("پرامپت شخصی شما")}
                  </p>
                  <div className="prompt-content-preview" dir="auto">
                    {prompt.content}
                  </div>
                  <div className="prompt-card-footer">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        startFromPrompt(prompt.content);
                        router.push("/chat");
                      }}
                    >
                      {t("استفاده در چت")}
                    </button>
                    <CopyButton text={prompt.content} label={t("کپی پرامپت")} />
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <p className="collection-footnote">
          {t(
            "پرامپت‌ها در همین مرورگر ذخیره می‌شوند. استفاده از آن‌ها یک پیش‌نویس می‌سازد و پیامی ارسال نمی‌کند.",
          )}
        </p>
      </div>
      {action && (
        <PromptDialog
          key={
            action.kind === "create"
              ? "create"
              : `${action.kind}-${action.prompt.id}`
          }
          action={action}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  );
}
