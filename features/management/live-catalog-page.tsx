"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Blocks,
  Cpu,
  Eye,
  GitCompareArrows,
  Layers3,
  MessageSquare,
  Pencil,
  Plug,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useChat } from "@/features/chat/chat-provider";
import { CatalogStatus } from "@/features/catalog/catalog-common";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { useI18n } from "@/lib/i18n";
import type { ManagedCombo, ManagementCatalog } from "@/lib/types/management";
import { useManagementCatalog } from "./use-management-catalog";
import { LiveFrame } from "./live-frame";
import {
  ManagementEditor,
  type ManagementSelection,
} from "./management-editor";

type Model = ManagementCatalog["models"][number];
type Detail =
  | { kind: "model"; model: Model }
  | { kind: "combo"; combo: ManagedCombo }
  | { kind: "provider"; id: string };
function CatalogDetail({
  detail,
  catalog,
  onClose,
  onEdit,
}: {
  detail: Detail;
  catalog: ManagementCatalog;
  onClose: () => void;
  onEdit: (selection: ManagementSelection) => void;
}) {
  const { t, number } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const title =
    detail.kind === "model"
      ? (detail.model.displayName ?? detail.model.id)
      : detail.kind === "combo"
        ? detail.combo.name
        : detail.id;
  const id =
    detail.kind === "model"
      ? detail.model.id
      : detail.kind === "combo"
        ? detail.combo.id
        : detail.id;
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="live-catalog-detail"
      className="catalog-detail-drawer"
      onClose={onClose}
    >
      <div className="catalog-drawer-heading">
        <span className="catalog-detail-icon">
          {detail.kind === "model" ? (
            <Cpu size={24} />
          ) : detail.kind === "combo" ? (
            <Blocks size={24} />
          ) : (
            <Plug size={24} />
          )}
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label={t("بستن جزئیات", "Close details")}
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      <div className="catalog-drawer-body">
        <p className="eyebrow">OMNIROUTE / {detail.kind.toUpperCase()}</p>
        <h2 id="live-catalog-detail" dir="auto">
          {title}
        </h2>
        <p className="live-identifier" dir="ltr">
          {id}
        </p>
        <CopyButton text={id} label={t("کپی شناسه", "Copy ID")} />
        {detail.kind === "model" && (
          <>
            <dl className="catalog-facts">
              <div>
                <dt>{t("ارائه‌دهنده", "Provider")}</dt>
                <dd>{detail.model.providerId}</dd>
              </div>
              <div>
                <dt>{t("نام مستعار", "Alias")}</dt>
                <dd>{detail.model.alias ?? t("نامشخص", "Unknown")}</dd>
              </div>
              <div>
                <dt>{t("پنجرهٔ زمینه", "Context window")}</dt>
                <dd>{number(detail.model.contextWindow)}</dd>
              </div>
            </dl>
            <h3>{t("قابلیت‌ها", "Capabilities")}</h3>
            <div className="catalog-capabilities">
              {detail.model.capabilities?.map((cap) => (
                <span key={cap}>{t(cap)}</span>
              )) ?? <span>{t("نامشخص", "Unknown")}</span>}
            </div>
            <div className="live-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  onEdit({ kind: "model-alias", record: detail.model })
                }
              >
                <Pencil size={16} />
                {t("ویرایش نام مستعار", "Edit alias")}
              </button>
            </div>
          </>
        )}
        {detail.kind === "combo" && (
          <>
            <p className="catalog-detail-description">
              {detail.combo.description ??
                t("توضیحی ثبت نشده است.", "No description recorded.")}
            </p>
            <dl className="catalog-facts">
              <div>
                <dt>{t("استراتژی", "Strategy")}</dt>
                <dd>{detail.combo.strategy ?? t("نامشخص", "Unknown")}</dd>
              </div>
              <div>
                <dt>{t("تعداد اعضا", "Members")}</dt>
                <dd>{number(detail.combo.steps.length)}</dd>
              </div>
              <div>
                <dt>{t("شناسهٔ فراخوانی", "Invocation ID")}</dt>
                <dd dir="auto">
                  {detail.combo.invocationId ??
                    t("در فهرست چت نیست", "Not listed for chat")}
                </dd>
              </div>
            </dl>
            <h3>{t("مدل‌ها به‌ترتیب اجرا", "Ordered targets")}</h3>
            <ol className="combo-member-list">
              {detail.combo.steps.map((step, i) => (
                <li key={i}>
                  <span className="combo-order-number">{number(i + 1)}</span>
                  <div>
                    <strong dir="auto">
                      {step.model ?? step.comboName ?? t("نامشخص", "Unknown")}
                    </strong>
                    <small>{step.kind}</small>
                  </div>
                </li>
              ))}
            </ol>
            <p className="field-hint">
              {t(
                "این اعضا مسیر اجرای یک درخواست را نشان نمی‌دهند.",
                "Membership does not represent an execution trace.",
              )}
            </p>
          </>
        )}
        {detail.kind === "provider" && (
          <>
            <p className="catalog-detail-description">
              {t(
                "اتصالات ثبت‌شده؛ فعال بودن اتصال تضمین سلامت لحظه‌ای نیست.",
                "Recorded connections; enabled status does not guarantee current health.",
              )}
            </p>
            {catalog.connections
              .filter((row) => row.providerId === detail.id)
              .map((row) => (
                <section className="live-connection" key={row.id}>
                  <strong dir="auto">{row.name ?? row.id}</strong>
                  <p>
                    {row.active
                      ? t("فعال", "Enabled")
                      : t("غیرفعال یا نامشخص", "Disabled or unknown")}{" "}
                    · {row.testStatus ?? t("نامشخص", "Unknown")}
                  </p>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() =>
                      onEdit({ kind: "provider-update", record: row })
                    }
                  >
                    <Pencil size={15} />
                    {t("ویرایش اتصال", "Edit connection")}
                  </button>
                </section>
              ))}
          </>
        )}
      </div>
    </Modal>
  );
}
function Comparison({
  models,
  onClose,
}: {
  models: Model[];
  onClose: () => void;
}) {
  const { t, number } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="live-compare-title"
      className="model-comparison-dialog"
      onClose={onClose}
    >
      <div className="picker-heading">
        <div>
          <h2 id="live-compare-title">
            {t("مقایسهٔ مدل‌ها", "Compare models")}
          </h2>
          <p>
            {t(
              "فقط دادهٔ ثبت‌شده؛ نبود اطلاعات به معنای نبود قابلیت نیست.",
              "Recorded data only; missing information does not mean a capability is absent.",
            )}
          </p>
        </div>
        <button
          className="icon-button"
          aria-label={t("بستن مقایسه", "Close comparison")}
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      <div
        className="live-table-scroll"
        role="region"
        tabIndex={0}
        aria-label={t("جدول مقایسه", "Comparison table")}
      >
        <table>
          <thead>
            <tr>
              <th>{t("ویژگی", "Attribute")}</th>
              {models.map((model) => (
                <th key={model.id} dir="auto">
                  {model.displayName ?? model.id}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              [t("شناسه", "ID"), (m: Model) => m.id],
              [t("ارائه‌دهنده", "Provider"), (m: Model) => m.providerId],
              [
                t("پنجرهٔ زمینه", "Context window"),
                (m: Model) => number(m.contextWindow),
              ],
              [
                t("نام مستعار", "Alias"),
                (m: Model) => m.alias ?? t("نامشخص", "Unknown"),
              ],
            ].map(([label, get]) => (
              <tr key={String(label)}>
                <th>{String(label)}</th>
                {models.map((m) => (
                  <td key={m.id} dir="auto">
                    {(get as (m: Model) => string)(m)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
export function LiveCatalogPage({
  section,
}: {
  section: "overview" | "providers" | "models" | "combos";
}) {
  const { t, number } = useI18n();
  const catalog = useManagementCatalog();
  const { data } = catalog;
  const [selection, setSelection] = useState<ManagementSelection | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [comparing, setComparing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState("");
  const [query, setQuery] = useState("");
  const [provider, setProvider] = useState("");
  const [status, setStatus] = useState("");
  const [strategy, setStrategy] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const router = useRouter();
  const chat = useChat();
  const matches = (value: string) =>
    value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const providers = [
    ...new Set(data?.connections.map((row) => row.providerId) ?? []),
  ];
  const titles = {
    overview: ["نمای کلی Gateway", "Gateway overview"],
    providers: ["ارائه‌دهندگان، در یک نگاه", "Your providers at a glance"],
    models: ["مدل مناسب کار شما", "The right model for your work"],
    combos: ["چند مدل، یک انتخاب", "Many models, one choice"],
  };
  const models =
    data?.models.filter(
      (row) =>
        (!provider || row.providerId === provider) &&
        (!status || row.status === status) &&
        (!favoritesOnly || chat.favoriteIds.includes(row.id)) &&
        matches(`${row.id} ${row.displayName ?? ""} ${row.alias ?? ""}`),
    ) ?? [];
  const combos =
    data?.combos.filter(
      (row) =>
        (!strategy || row.strategy === strategy) &&
        matches(
          `${row.name} ${row.strategy} ${row.steps.map((s) => s.model ?? s.comboName).join(" ")}`,
        ),
    ) ?? [];
  const visibleProviders = providers.filter((id) =>
    matches(
      id +
        " " +
        (data?.connections
          .filter((row) => row.providerId === id)
          .map((row) => row.name)
          .join(" ") ?? ""),
    ),
  );
  const resultCount =
    section === "models"
      ? models.length
      : section === "combos"
        ? combos.length
        : visibleProviders.length;
  function start(id?: string) {
    if (id && chat.startWithTarget(id)) router.push("/chat");
  }
  function edit(value: ManagementSelection) {
    setDetail(null);
    setSelection(value);
  }
  return (
    <LiveFrame
      title={t(titles[section][0], titles[section][1])}
      description={t(
        "مدل‌ها، اتصال‌ها و مسیرهای خود را با اطلاعات واقعی درگاه مدیریت کنید.",
        "Manage your models, connections and routes with live gateway data.",
      )}
      {...catalog}
    >
      {feedback && (
        <p className="combo-save-feedback" role="status">
          {t(feedback)}
        </p>
      )}
      {data && (
        <>
          {section === "overview" ? (
            <>
              <section className="live-overview-hero">
                <div className="live-overview-mark">
                  <NetworkIcon />
                </div>
                <div>
                  <span className="eyebrow">OMNIROUTE WORKSPACE</span>
                  <h2>
                    {t(
                      "همهٔ مسیرها، یک فضای کاری",
                      "Every route, one workspace",
                    )}
                  </h2>
                  <p>
                    {t(
                      "اتصال مدیریتی برقرار است. وضعیت هر ارائه‌دهنده را مستقل بررسی کنید.",
                      "Management is connected. Review each provider's status independently.",
                    )}
                  </p>
                </div>
                <span className="live-source-badge">
                  <ShieldCheck size={15} />
                  {t("دادهٔ واقعی", "Live data")}
                </span>
              </section>
              <section className="observation-kpis live-overview-kpis">
                {[
                  [t("ارائه‌دهندگان", "Providers"), providers.length, Plug],
                  [
                    t("اتصال ثبت‌شده", "Connections"),
                    data.connections.length,
                    Server,
                  ],
                  [t("مدل‌ها", "Models"), data.models.length, Cpu],
                  [t("کامبوها", "Combos"), data.combos.length, Blocks],
                ].map(([label, value, Icon]) => {
                  const Mark = Icon as typeof Cpu;
                  return (
                    <article className="observation-kpi" key={String(label)}>
                      <div>
                        <span>{String(label)}</span>
                        <Mark size={18} />
                      </div>
                      <p>
                        <strong>{number(value as number)}</strong>
                      </p>
                      <small>
                        {t("ثبت‌شده روی درگاه", "Recorded by the gateway")}
                      </small>
                    </article>
                  );
                })}
              </section>
              <div className="live-overview-links">
                {[
                  [
                    "/gateway/providers",
                    t("ارائه‌دهندگان", "Providers"),
                    t("اتصال‌ها و دسترسی‌ها", "Connections and access"),
                    Plug,
                  ],
                  [
                    "/gateway/models",
                    t("مدل‌ها", "Models"),
                    t("مقایسه و انتخاب مدل", "Compare and choose models"),
                    Cpu,
                  ],
                  [
                    "/gateway/combos",
                    t("کامبوها", "Combos"),
                    t(
                      "ترتیب و استراتژی مسیریابی",
                      "Routing order and strategy",
                    ),
                    Blocks,
                  ],
                ].map(([href, label, desc, Icon]) => {
                  const Mark = Icon as typeof Cpu;
                  return (
                    <button
                      className="provider-card live-overview-link"
                      key={String(href)}
                      onClick={() => router.push(String(href))}
                    >
                      <span className="catalog-detail-icon">
                        <Mark size={22} />
                      </span>
                      <strong>{String(label)}</strong>
                      <span>{String(desc)}</span>
                      <ArrowUpRight size={18} />
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="live-catalog-topline">
                <p className="field-hint">
                  {t(
                    "فهرست دریافت‌شده از OmniRoute",
                    "Inventory from OmniRoute",
                  )}
                </p>
                {section === "combos" && (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => edit({ kind: "combo-create" })}
                  >
                    <Plus size={17} />
                    {t("ساخت کامبو روی درگاه", "Create gateway combo")}
                  </button>
                )}
              </div>
              <div className="catalog-filter-bar">
                <label className="collection-search">
                  <Search size={18} aria-hidden="true" />
                  <input
                    type="search"
                    aria-label={t("جستجو", "Search")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t(
                      "نام، شناسه یا ارائه‌دهنده…",
                      "Name, ID or provider…",
                    )}
                  />
                </label>
                {section === "models" && (
                  <>
                    <label className="catalog-select-label">
                      {t("ارائه‌دهنده", "Provider")}
                      <select
                        aria-label={t("ارائه‌دهنده", "Provider")}
                        value={provider}
                        onChange={(e) => setProvider(e.target.value)}
                      >
                        <option value="">
                          {t("همهٔ ارائه‌دهندگان", "All providers")}
                        </option>
                        {[
                          ...new Set(data.models.map((row) => row.providerId)),
                        ].map((id) => (
                          <option key={id}>{id}</option>
                        ))}
                      </select>
                    </label>
                    <label className="catalog-select-label">
                      {t("وضعیت", "Status")}
                      <select
                        aria-label={t("وضعیت", "Status")}
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                      >
                        <option value="">
                          {t("همهٔ وضعیت‌ها", "All statuses")}
                        </option>
                        <option value="available">
                          {t("در دسترس", "Available")}
                        </option>
                        <option value="unavailable">
                          {t("خارج از دسترس", "Unavailable")}
                        </option>
                        <option value="unknown">
                          {t("نامشخص", "Unknown")}
                        </option>
                      </select>
                    </label>
                  </>
                )}
                {section === "combos" && (
                  <label className="catalog-select-label">
                    {t("استراتژی", "Strategy")}
                    <select
                      aria-label={t("استراتژی", "Strategy")}
                      value={strategy}
                      onChange={(e) => setStrategy(e.target.value)}
                    >
                      <option value="">
                        {t("همهٔ استراتژی‌ها", "All strategies")}
                      </option>
                      {[
                        ...new Set(
                          data.combos.flatMap((row) =>
                            row.strategy ? [row.strategy] : [],
                          ),
                        ),
                      ].map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  className="catalog-link-button"
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setProvider("");
                    setStatus("");
                    setStrategy("");
                    setFavoritesOnly(false);
                  }}
                >
                  {t("پاک کردن فیلترها", "Clear filters")}
                </button>
              </div>
              <div className="catalog-model-toolbar">
                <p role="status">
                  {number(resultCount)}{" "}
                  {t(
                    section === "models"
                      ? "مدل"
                      : section === "combos"
                        ? "کامبو"
                        : "ارائه‌دهنده",
                  )}
                </p>
                {section === "models" && (
                  <div className="live-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      aria-pressed={favoritesOnly}
                      onClick={() => setFavoritesOnly(!favoritesOnly)}
                    >
                      <Star size={15} />
                      {t("فقط علاقه‌مندی‌ها", "Favorites only")}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={selectedIds.length < 2}
                      onClick={() => setComparing(true)}
                    >
                      <GitCompareArrows size={16} />
                      {t("مقایسهٔ مدل‌ها", "Compare models")} (
                      {number(selectedIds.length)})
                    </button>
                  </div>
                )}
              </div>
              {resultCount === 0 && (
                <div className="collection-empty catalog-state">
                  <Search size={28} aria-hidden="true" />
                  <h2>{t("نتیجه‌ای پیدا نشد", "No matching results")}</h2>
                  <p>
                    {t(
                      "جستجو یا فیلترها را تغییر دهید.",
                      "Try another search or change your filters.",
                    )}
                  </p>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setProvider("");
                      setStatus("");
                      setStrategy("");
                      setFavoritesOnly(false);
                    }}
                  >
                    {t("پاک کردن فیلترها", "Clear filters")}
                  </button>
                </div>
              )}
              {section === "models" && (
                <section
                  className="catalog-model-list"
                  aria-label={t("فهرست مدل‌ها", "Models")}
                >
                  {models.map((row) => {
                    const favorite = chat.favoriteIds.includes(row.id),
                      selected = selectedIds.includes(row.id);
                    return (
                      <article
                        className={`catalog-model-card ${selected ? "is-compared" : ""}`}
                        key={row.id}
                        aria-label={row.displayName ?? row.id}
                      >
                        <div className="model-card-heading">
                          <label className="model-compare-checkbox">
                            <input
                              type="checkbox"
                              aria-label={t("مقایسهٔ {0}", {
                                0: row.displayName ?? row.id,
                              })}
                              checked={selected}
                              disabled={!selected && selectedIds.length >= 4}
                              onChange={() =>
                                setSelectedIds(
                                  selected
                                    ? selectedIds.filter((id) => id !== row.id)
                                    : [...selectedIds, row.id],
                                )
                              }
                            />
                          </label>
                          <span className="catalog-model-icon">
                            <Cpu size={21} />
                          </span>
                          <div className="catalog-model-name">
                            <h2 dir="auto">{row.displayName ?? row.id}</h2>
                            <p dir="ltr">{row.id}</p>
                          </div>
                          <CatalogStatus status={row.status} />
                          <button
                            type="button"
                            className={`icon-button model-favorite-button ${favorite ? "model-is-favorite" : ""}`}
                            aria-label={t(
                              favorite
                                ? "حذف از علاقه‌مندی‌ها"
                                : "افزودن به علاقه‌مندی‌ها",
                            )}
                            aria-pressed={favorite}
                            disabled={!chat.favoritesReady}
                            onClick={() => chat.toggleFavorite(row.id)}
                          >
                            <Star
                              size={18}
                              fill={favorite ? "currentColor" : "none"}
                            />
                          </button>
                        </div>
                        <div className="model-card-main">
                          <dl className="model-card-facts">
                            <div>
                              <dt>{t("ارائه‌دهنده", "Provider")}</dt>
                              <dd dir="auto">{row.providerId}</dd>
                            </div>
                            <div>
                              <dt>{t("پنجرهٔ زمینه", "Context window")}</dt>
                              <dd>{number(row.contextWindow)}</dd>
                            </div>
                            <div>
                              <dt>{t("نام مستعار", "Alias")}</dt>
                              <dd dir="auto">
                                {row.alias ?? t("نامشخص", "Unknown")}
                              </dd>
                            </div>
                          </dl>
                          <div className="model-card-bottom">
                            <div className="catalog-capabilities">
                              {row.capabilities?.length ? (
                                row.capabilities.map((cap) => (
                                  <span key={cap}>{t(cap)}</span>
                                ))
                              ) : (
                                <span className="unknown-capability">
                                  {t(
                                    "قابلیت‌ها نامشخص",
                                    "Capabilities unknown",
                                  )}
                                </span>
                              )}
                            </div>
                            <div className="model-card-actions">
                              <button
                                className="secondary-button"
                                onClick={() =>
                                  setDetail({ kind: "model", model: row })
                                }
                              >
                                <Eye size={15} />
                                {t("جزئیات مدل", "Model details")}
                              </button>
                              <button
                                className="secondary-button"
                                onClick={() =>
                                  edit({ kind: "model-alias", record: row })
                                }
                              >
                                <Pencil size={15} />
                                {t("ویرایش نام مستعار", "Edit alias")}
                              </button>
                              <button
                                className="secondary-button"
                                disabled={!row.invocationId || chat.streaming}
                                title={
                                  !row.invocationId
                                    ? t(
                                        "در فهرست چت نیست",
                                        "Not listed for chat",
                                      )
                                    : undefined
                                }
                                onClick={() => start(row.invocationId)}
                              >
                                <MessageSquare size={15} />
                                {t("گفتگو با مدل", "Chat with model")}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}
              {section === "combos" && (
                <section
                  className="combo-grid"
                  aria-label={t("فهرست کامبوها", "Combos")}
                >
                  {combos.map((row) => (
                    <article
                      className="combo-card"
                      key={row.id}
                      aria-label={row.name}
                    >
                      <div className="combo-card-heading">
                        <span className="catalog-detail-icon">
                          <Blocks size={23} />
                        </span>
                        <div>
                          <h2 dir="auto">{row.name}</h2>
                          <p dir="ltr">{row.id}</p>
                        </div>
                        <span
                          className="live-source-dot"
                          title={t("دادهٔ واقعی", "Live data")}
                        />
                      </div>
                      <div className="combo-kind-tags">
                        <span>{t("کامبو", "Combo")}</span>
                        <span>{t("روی درگاه", "Gateway")}</span>
                      </div>
                      <p className="combo-card-description">
                        {row.description ??
                          t(
                            "چند هدف با یک شناسهٔ قابل فراخوانی.",
                            "Multiple targets behind one invocation ID.",
                          )}
                      </p>
                      <dl className="combo-card-facts">
                        <div>
                          <dt>{t("استراتژی", "Strategy")}</dt>
                          <dd>{row.strategy ?? t("نامشخص", "Unknown")}</dd>
                        </div>
                        <div>
                          <dt>{t("تعداد اعضا", "Members")}</dt>
                          <dd>{number(row.steps.length)}</dd>
                        </div>
                      </dl>
                      <ol className="combo-member-list">
                        {row.steps.slice(0, 3).map((step, i) => (
                          <li key={i}>
                            <span className="combo-order-number">
                              {number(i + 1)}
                            </span>
                            <div>
                              <strong dir="auto">
                                {step.model ??
                                  step.comboName ??
                                  t("نامشخص", "Unknown")}
                              </strong>
                              <small>{step.kind}</small>
                            </div>
                          </li>
                        ))}
                      </ol>
                      {row.steps.length > 3 && (
                        <p className="field-hint">
                          + {number(row.steps.length - 3)}{" "}
                          {t("عضو دیگر", "more targets")}
                        </p>
                      )}
                      <div className="combo-card-actions">
                        <button
                          className="secondary-button"
                          onClick={() =>
                            setDetail({ kind: "combo", combo: row })
                          }
                        >
                          <Eye size={15} />
                          {t("جزئیات کامبو", "Combo details")}
                        </button>
                        <button
                          className="secondary-button"
                          onClick={() =>
                            edit({ kind: "combo-update", record: row })
                          }
                        >
                          <Pencil size={15} />
                          {t("ویرایش کامبو", "Edit combo")}
                        </button>
                        <button
                          className="icon-button"
                          aria-label={t("حذف کامبو", "Delete combo")}
                          onClick={() =>
                            edit({ kind: "combo-delete", record: row })
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          className="primary-button"
                          disabled={!row.invocationId || chat.streaming}
                          onClick={() => start(row.invocationId)}
                        >
                          <MessageSquare size={15} />
                          {t("گفتگو با کامبو", "Chat with combo")}
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              )}
              {section === "providers" && (
                <section
                  className="provider-grid"
                  aria-label={t("فهرست ارائه‌دهندگان", "Providers")}
                >
                  {visibleProviders.map((id) => {
                    const connections = data.connections.filter(
                        (row) => row.providerId === id,
                      ),
                      active = connections.filter(
                        (row) => row.active === true,
                      ).length;
                    return (
                      <article className="provider-card" key={id}>
                        <div className="provider-card-header">
                          <span className="catalog-provider-mark">
                            <Plug size={23} />
                          </span>
                          <div>
                            <h2 dir="auto">{id}</h2>
                            <p>{t("اتصالات درگاه", "Gateway connections")}</p>
                          </div>
                          <CatalogStatus status="unknown" />
                        </div>
                        <p className="provider-card-description">
                          {t(
                            "اتصال‌های این ارائه‌دهنده و تنظیمات دسترسی را مدیریت کنید.",
                            "Manage this provider's connections and access settings.",
                          )}
                        </p>
                        <dl className="provider-card-facts">
                          <div>
                            <dt>{t("اتصال ثبت‌شده", "Connections")}</dt>
                            <dd>{number(connections.length)}</dd>
                          </div>
                          <div>
                            <dt>{t("اتصال فعال", "Enabled")}</dt>
                            <dd>{number(active)}</dd>
                          </div>
                        </dl>
                        <div className="provider-card-footer">
                          <button
                            className="secondary-button"
                            onClick={() => setDetail({ kind: "provider", id })}
                          >
                            <Eye size={15} />
                            {t("جزئیات ارائه‌دهنده", "Provider details")}
                          </button>
                          <button
                            className="catalog-link-button"
                            onClick={() => {
                              router.push("/gateway/models");
                            }}
                          >
                            {t("مدل‌های ارائه‌دهنده", "View models")}
                            <ArrowUpRight size={15} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}
            </>
          )}
          <p className="collection-footnote">
            {t("آخرین دریافت", "Last refreshed")}: <bdi>{data.checkedAt}</bdi> ·{" "}
            {t(
              "فقط دادهٔ ثبت‌شده نمایش داده می‌شود.",
              "Only recorded data is shown.",
            )}
          </p>
          {detail && (
            <CatalogDetail
              detail={detail}
              catalog={data}
              onClose={() => setDetail(null)}
              onEdit={edit}
            />
          )}
          {comparing && (
            <Comparison
              models={data.models.filter((row) => selectedIds.includes(row.id))}
              onClose={() => setComparing(false)}
            />
          )}
          {selection && (
            <ManagementEditor
              key={
                selection.kind +
                ("record" in selection ? selection.record.id : "new")
              }
              selection={selection}
              catalog={data}
              onClose={() => setSelection(null)}
              onSaved={() => {
                setSelection(null);
                setFeedback(
                  t("تغییر روی درگاه ثبت شد.", "Changes saved to the gateway."),
                );
                catalog.reload();
                chat.retryCatalog();
              }}
            />
          )}
        </>
      )}
    </LiveFrame>
  );
}
function NetworkIcon() {
  return <Layers3 size={32} aria-hidden="true" />;
}
