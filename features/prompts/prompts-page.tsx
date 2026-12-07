"use client";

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
import { promptCategories } from "@/lib/adapters/mock/prompt-data";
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
              کلمات خوب، برای دفعهٔ بعد
            </h1>
            <p>
              پرامپت‌های کاربردی‌تان را یک‌جا نگه دارید و دوباره استفاده کنید.
            </p>
          </div>
          <button
            type="button"
            className="primary-button"
            onClick={() => setAction({ kind: "create" })}
          >
            <Plus size={17} aria-hidden="true" />
            پرامپت جدید
          </button>
        </div>
        <div className="collection-summary">
          <BookOpen size={17} aria-hidden="true" />
          <span>
            {prompts.length.toLocaleString("fa-IR")} پرامپت در کتابخانه
          </span>
          <span className="collection-local-tag">فقط در این مرورگر</span>
        </div>
        <div className="collection-controls">
          <div
            className="collection-tabs category-tabs"
            role="group"
            aria-label="فیلتر دسته‌بندی پرامپت"
          >
            <button
              type="button"
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
            >
              همه
            </button>
            {Object.entries(promptCategories).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={category === key}
                onClick={() => setCategory(key as PromptCategory)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="collection-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="جستجوی پرامپت‌ها"
              placeholder="جستجو در عنوان یا متن…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>
        {!storageReady ? (
          <div className="collection-loading" role="status">
            در حال خواندن کتابخانهٔ این مرورگر…
          </div>
        ) : filtered.length === 0 ? (
          <div className="collection-empty">
            <BookOpen size={30} aria-hidden="true" />
            <h2>
              {prompts.length === 0
                ? "کتابخانه آمادهٔ ایده‌های شماست"
                : "پرامپتی پیدا نشد"}
            </h2>
            <p>
              {prompts.length === 0
                ? "اولین پرامپت خود را بسازید تا بعداً سریع‌تر شروع کنید."
                : "جستجو یا دسته‌بندی را تغییر دهید."}
            </p>
            {prompts.length === 0 ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setAction({ kind: "create" })}
              >
                ساخت اولین پرامپت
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
                پاک کردن فیلترها
              </button>
            )}
          </div>
        ) : (
          <div className="prompt-grid" aria-label="پرامپت‌های کتابخانه">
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
                      {promptCategories[prompt.category]}
                    </span>
                    {prompt.sample && <span className="sample-tag">نمونه</span>}
                    <div className="prompt-card-actions">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`ویرایش ${prompt.title}`}
                        title="ویرایش پرامپت"
                        onClick={() => setAction({ kind: "edit", prompt })}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button destructive-control"
                        aria-label={`حذف پرامپت ${prompt.title}`}
                        title="حذف پرامپت"
                        onClick={() => setAction({ kind: "delete", prompt })}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <h2>{prompt.title}</h2>
                  <p className="prompt-description">
                    {prompt.description || "پرامپت شخصی شما"}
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
                      استفاده در چت
                    </button>
                    <CopyButton text={prompt.content} label="کپی پرامپت" />
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <p className="collection-footnote">
          پرامپت‌ها در همین مرورگر ذخیره می‌شوند. استفاده از آن‌ها یک پیش‌نویس
          می‌سازد و پیامی ارسال نمی‌کند.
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
