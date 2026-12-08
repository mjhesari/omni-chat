"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Blocks,
  Code2,
  Lightbulb,
  Network,
  Plus,
  Sparkles,
} from "lucide-react";
import { promptStarters } from "@/lib/chat-starters";
import { useChat } from "./chat-provider";
import { Composer } from "./composer";
import { MessageList } from "./message-list";
import { ModelPicker } from "./model-picker";
import { ChatDetails } from "./chat-details";
import "./chat.css";
import { usePreferences } from "@/features/settings/preferences-provider";

const starterIcons = [Lightbulb, Code2, Blocks];

export function ChatWorkspace() {
  const {
    active,
    streaming,
    setDraft,
    newConversation,
    target,
    storageReady,
    mode,
    catalogStatus,
    catalogError,
    retryCatalog,
  } = useChat();
  const { preferences } = usePreferences();
  const scrollArea = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const [showScroll, setShowScroll] = useState(false);
  const empty = active.messages.length === 0;

  useEffect(() => {
    const element = scrollArea.current;
    if (element && nearBottom.current) element.scrollTop = element.scrollHeight;
  }, [active.messages]);

  useEffect(() => {
    nearBottom.current = true;
    const element = scrollArea.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [active.id]);

  function scrollToBottom() {
    nearBottom.current = true;
    scrollArea.current?.scrollTo({
      top: scrollArea.current.scrollHeight,
      behavior:
        preferences.reduceMotion ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
    });
  }

  return (
    <div className="chat-workspace">
      {!empty && <h1 className="sr-only">{active.title}</h1>}
      <div className="chat-toolbar">
        <div className="target-controls">
          <ModelPicker />
          <span className="chat-mode-label">
            {mode === "gateway"
              ? "درگاه واقعی"
              : target?.kind === "combo"
                ? "کامبوی نمونه"
                : "مدل نمونه"}
          </span>
        </div>
        <div className="chat-toolbar-actions">
          {streaming && (
            <span className="toolbar-stream-status" role="status">
              در حال پاسخ…
            </span>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label="شروع گفتگوی جدید"
            title="شروع گفتگوی جدید"
            onClick={newConversation}
            disabled={!storageReady}
          >
            <Plus size={20} aria-hidden="true" />
          </button>
          <ChatDetails />
        </div>
      </div>
      {catalogStatus === "error" && (
        <div className="storage-notice" role="alert">
          <p>{catalogError}</p>
          <button
            type="button"
            className="secondary-button"
            onClick={retryCatalog}
          >
            تلاش دوباره
          </button>
        </div>
      )}
      {mode === "gateway" && catalogStatus === "ready" && !target && (
        <p className="field-hint" role="status">
          مدل این گفتگو در فهرست فعلی نیست؛ یک مدل یا کامبوی درگاه را انتخاب
          کنید.
        </p>
      )}
      <div
        ref={scrollArea}
        className="chat-scroll-area"
        onScroll={() => {
          const element = scrollArea.current;
          if (!element) return;
          nearBottom.current =
            element.scrollHeight - element.scrollTop - element.clientHeight <
            100;
          setShowScroll(!nearBottom.current);
        }}
      >
        {empty ? (
          <section
            className="chat-welcome"
            aria-labelledby="chat-welcome-title"
          >
            <div className="welcome-mark">
              <Network size={32} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="eyebrow">
              فضای کاری اختصاصی شما برای <span dir="ltr">OmniRoute</span>
            </p>
            <h1 id="chat-welcome-title">
              امروز از کجا <span>شروع کنیم؟</span>
            </h1>
            <p>یک ایده، یک سؤال یا کاری که منتظر شروع است.</p>
            <div className="starter-grid">
              {promptStarters.map((starter, index) => {
                const Icon = starterIcons[index];
                return (
                  <button
                    type="button"
                    className="starter-card"
                    disabled={!storageReady}
                    key={starter.id}
                    onClick={() => {
                      setDraft(starter.prompt);
                      document.getElementById("chat-composer")?.focus();
                    }}
                  >
                    <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
                    <strong>{starter.title}</strong>
                    <span>{starter.description}</span>
                  </button>
                );
              })}
            </div>
            <div className="mock-welcome-note">
              <Sparkles size={15} aria-hidden="true" />
              {mode === "gateway"
                ? "چت واقعی · با ارسال، متن گفتگو به OmniRoute فرستاده می‌شود."
                : "نسخهٔ آزمایشی چت · پاسخ‌ها از پیش آماده هستند."}
            </div>
          </section>
        ) : (
          <MessageList key={active.id} />
        )}
      </div>
      {showScroll && !empty && (
        <button
          type="button"
          className="scroll-bottom-button"
          aria-label="رفتن به آخرین پیام"
          onClick={scrollToBottom}
        >
          <ArrowDown size={17} aria-hidden="true" />
        </button>
      )}
      <Composer key={active.id} />
    </div>
  );
}
