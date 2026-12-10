"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Blocks,
  ChevronRight,
  Cpu,
  FolderOpen,
  Info,
  MessageSquare,
  Network,
  Settings2,
  ShieldCheck,
  X,
} from "lucide-react";
import { useChat } from "@/features/chat/chat-provider";
import { usePreferences } from "@/features/settings/preferences-provider";
import { useI18n } from "@/lib/i18n";
import { sortConversations } from "@/lib/workspace-utils";

const inspectorViews = [
  { id: "context", label: "جزئیات", english: "Details", icon: Info },
  { id: "conversations", label: "گفتگوها", english: "Conversations", icon: MessageSquare },
  { id: "models", label: "مدل‌ها", english: "Models", icon: Cpu },
] as const;

export function WorkspaceInspector({
  titleId,
  onClose,
}: {
  titleId: string;
  onClose: () => void;
}) {
  const { t, dir, number } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const { active, target, targets, conversations, selectConversation, mode, catalogStatus, streaming } = useChat();
  const { preferences } = usePreferences();
  const [view, setView] = useState<(typeof inspectorViews)[number]["id"]>("context");
  const recent = sortConversations(conversations.filter((item) => !item.archived && (item.messages.length > 0 || item.titleEdited || item.draft.trim()))).slice(0, 8);
  const isChat = pathname === "/chat";
  const isAgent = pathname === "/projects" || pathname.startsWith("/agent/");
  const conversationStatus = streaming
    ? t("در حال پاسخ…")
    : catalogStatus === "loading"
      ? t("در حال بارگذاری…")
      : catalogStatus === "error"
        ? t("فهرست در دسترس نیست")
        : target?.status === "available"
          ? t("آماده", "Ready")
          : t("انتخاب مدل");

  function navigate() {
    if (window.matchMedia("(max-width: 1099px)").matches) onClose();
  }

  return (
    <div className="inspector-content" dir={dir}>
      <header className="inspector-header">
        <h2 id={titleId}>{t("محیط کاری")}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label={t("بستن پنل جزئیات", "Close details panel")}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <div className="inspector-view-switch" role="group" aria-label={t("نمای پنل جزئیات", "Details panel view")}>
        {inspectorViews.map(({ id, label, english, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} title={t(label, english)}>
            <Icon size={16} aria-hidden="true" />
            <span>{t(label, english)}</span>
          </button>
        ))}
      </div>
      <div className="inspector-scroll">
        {view === "context" && (
          <>
            <div className="inspector-section-heading">
              <span>{t("فضای جاری", "Current workspace")}</span>
              <span className="inspector-local-dot" aria-hidden="true" />
            </div>
            <section className="inspector-project">
              <FolderOpen size={20} aria-hidden="true" />
              <div>
                <h3>{preferences.workspaceName === "فضای شخصی" ? t("فضای شخصی") : preferences.workspaceName}</h3>
                <p>{isAgent ? t("پروژه‌های محلی", "Local projects") : t("ذخیره فقط در همین مرورگر")}</p>
              </div>
            </section>
            {isChat ? (
              <>
                <div className="inspector-section-heading"><span>{t("گفتگوی جاری", "Current conversation")}</span><MessageSquare size={14} aria-hidden="true" /></div>
                <section className="inspector-card">
                  <h3 dir="auto">{active.title === "چت جدید" && !active.titleEdited ? t("چت جدید") : active.title}</h3>
                  <dl className="inspector-facts">
                    <div><dt>{t("پیام‌ها", "Messages")}</dt><dd>{number(active.messages.length)}</dd></div>
                    <div><dt>{t("وضعیت", "Status")}</dt><dd className={streaming ? "inspector-accent" : undefined}>{conversationStatus}</dd></div>
                    <div><dt>Temperature</dt><dd>{number(active.parameters.temperature)}</dd></div>
                    <div><dt>{t("سقف توکن")}</dt><dd>{number(active.parameters.maxTokens)}</dd></div>
                  </dl>
                </section>
                <div className="inspector-section-heading"><span>{t("مدل انتخاب‌شده", "Selected model")}</span><Cpu size={14} aria-hidden="true" /></div>
                <section className="inspector-card inspector-model-card">
                  <div className="inspector-model-heading"><Cpu size={17} aria-hidden="true" /><h3 dir="ltr">{target?.name ?? t("انتخاب مدل")}</h3></div>
                  <p>{target?.provider ?? t("فهرست مدل‌ها آماده نیست؛ از انتخاب مدل دوباره تلاش کنید.")}</p>
                  {target && <div className="inspector-tags"><span>{target.kind === "combo" ? t("کامبو") : t("مدل")}</span>{target.capabilities.map((capability) => <span key={capability}>{t(capability)}</span>)}</div>}
                </section>
                {active.parameters.systemPrompt && <section className="inspector-card"><h3>{t("پرامپت سیستمی")}</h3><p className="inspector-system-prompt" dir="auto">{active.parameters.systemPrompt}</p></section>}
              </>
            ) : (
              <section className="inspector-card inspector-guide">
                {isAgent ? <ShieldCheck size={22} aria-hidden="true" /> : <Network size={22} aria-hidden="true" />}
                <h3>{isAgent ? t("پروژه‌های محلی", "Local projects") : t("درگاه هوش مصنوعی")}</h3>
                <p>{isAgent ? t("فضای کاری خود را متصل کنید و فایل‌ها، گفتگوها و پیشنهادهای تغییر را مرور کنید.", "Connect your workspace to explore files, conversations and proposed changes.") : t("مدل‌ها، ارائه‌دهندگان و درخواست‌ها را از یک فضای کاری مدیریت کنید.", "Manage models, providers and requests from one workspace.")}</p>
                <Link href={isAgent ? "/projects" : "/gateway"} onClick={navigate} aria-label={isAgent ? t("رفتن به پروژه‌های محلی", "Go to local projects") : t("رفتن به نمای کلی درگاه", "Go to gateway overview")}>{isAgent ? t("پروژه‌های محلی", "Local projects") : t("نمای کلی")}<ArrowUpRight size={15} aria-hidden="true" /></Link>
              </section>
            )}
            <div className="inspector-section-heading"><span>{t("دسترسی سریع", "Quick access")}</span></div>
            <div className="inspector-links">
              <Link href="/projects" onClick={navigate} aria-label={t("باز کردن پروژه‌های محلی", "Open local projects")}><FolderOpen size={16} aria-hidden="true" />{t("پروژه‌های محلی", "Local projects")}<ChevronRight size={14} aria-hidden="true" /></Link>
              <Link href="/gateway/models" onClick={navigate} aria-label={t("باز کردن مدل‌ها", "Open models")}><Cpu size={16} aria-hidden="true" />{t("مدل‌ها")}<ChevronRight size={14} aria-hidden="true" /></Link>
              <Link href="/settings/appearance" onClick={navigate} aria-label={`${t("ظاهر و دسترس‌پذیری")} (${t("دسترسی سریع", "Quick access")})`}><Settings2 size={16} aria-hidden="true" />{t("ظاهر و دسترس‌پذیری")}<ChevronRight size={14} aria-hidden="true" /></Link>
            </div>
          </>
        )}
        {view === "conversations" && (
          <>
            <div className="inspector-section-heading"><span>{t("گفتگوهای اخیر")}</span><span>{number(recent.length)}</span></div>
            {recent.length === 0 && <div className="inspector-empty"><MessageSquare size={24} aria-hidden="true" /><p>{t("هنوز گفتگویی شروع نشده است.")}</p><Link className="secondary-button" href="/chat" onClick={navigate}>{t("چت جدید")}</Link></div>}
            {recent.map((item) => (
              <button className="inspector-conversation" key={item.id} type="button" aria-label={`${t("باز کردن گفتگو", "Open conversation")}: ${item.title}`} aria-pressed={item.id === active.id} onClick={() => { selectConversation(item.id); router.push("/chat"); navigate(); }}>
                <MessageSquare size={16} aria-hidden="true" /><span><strong dir="auto">{item.title}</strong><small>{number(item.messages.length)} {t("پیام", "messages")}</small></span><ChevronRight size={14} aria-hidden="true" />
              </button>
            ))}
            <Link className="inspector-all-link" href="/chats" onClick={navigate}>{t("همهٔ گفتگوها", "All conversations")}<ArrowUpRight size={14} aria-hidden="true" /></Link>
          </>
        )}
        {view === "models" && (
          <>
            <div className="inspector-section-heading"><span>{t("مدل‌ها")}</span><span>{number(targets.length)}</span></div>
            {catalogStatus !== "ready" && <p className="inspector-empty">{catalogStatus === "loading" ? t("در حال بارگذاری…") : t("فهرست در دسترس نیست")}</p>}
            {targets.map((item) => <div className="inspector-catalog-item" key={item.id}>{item.kind === "combo" ? <Blocks size={17} aria-hidden="true" /> : <Cpu size={17} aria-hidden="true" />}<div><strong dir="ltr">{item.name}</strong><small>{item.provider}</small></div><span className={`inspector-model-status ${item.status === "available" ? "is-available" : ""}`} title={item.status === "available" ? t("در دسترس", "Available") : t("نامشخص")}><span className="sr-only">{item.status === "available" ? t("در دسترس", "Available") : t("نامشخص")}</span></span></div>)}
            <Link className="inspector-all-link" href="/gateway/models" onClick={navigate}>{t("مشاهدهٔ مدل‌ها", "Browse models")}<ArrowUpRight size={14} aria-hidden="true" /></Link>
          </>
        )}
      </div>
      <footer className="inspector-footer"><ShieldCheck size={14} aria-hidden="true" /><span>{mode === "mock" ? t("نسخهٔ آزمایشی · Mock") : "OmniRoute"}</span><span className="inspector-footer-state">{t("محلی")}</span></footer>
    </div>
  );
}
