"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronRight, Folder, HardDrive, House, LoaderCircle, Search, X } from "lucide-react";
import { agentAdapter } from "@/lib/adapters/agent";
import type { ProjectFolderListing } from "@/lib/contracts/project-folders";
import { useI18n } from "@/lib/i18n";

export function ProjectFolderPicker({ initialPath, onSelect, onClose }: {
  initialPath?: string;
  onSelect: (path: string) => void;
  onClose: () => void;
}) {
  const { t, number } = useI18n();
  const [location, setLocation] = useState({ path: initialPath, revision: 0 });
  const [listing, setListing] = useState<ProjectFolderListing | null>(null);
  const [query, setQuery] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => { closeButton.current?.focus(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void agentAdapter.projectFolders({
        ...(location.path ? { path: location.path } : {}),
        ...(query.trim() ? { query: query.trim() } : {}),
        showHidden,
      }, controller.signal).then((view) => {
        if (!controller.signal.aborted) { setListing(view); setError(""); }
      }).catch((e) => {
        if (controller.signal.aborted) return;
        setError(e?.code === "forbidden"
          ? t("اجازهٔ مشاهدهٔ این پوشه را ندارید. یک مسیر دیگر را انتخاب کنید.", "You cannot browse this folder. Choose another location.")
          : e?.code === "invalid_request"
            ? t("این پوشه پیدا نشد. از ریشه یا پوشهٔ شخصی دوباره شروع کنید.", "Folder not found. Start again from the system root or your home folder.")
            : t("دریافت پوشه‌ها ممکن نشد. دوباره تلاش کنید.", "Could not load folders. Try again."));
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, query ? 200 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [location, query, showHidden, t]);

  function navigate(path?: string) {
    setLoading(true); setError(""); setQuery("");
    setLocation((old) => ({ path, revision: old.revision + 1 }));
  }
  const parts = listing?.path.split("/").filter(Boolean) ?? [];
  const breadcrumbs = [
    { name: "/", path: listing?.rootPath ?? "/" },
    ...parts.map((name, index) => ({ name, path: "/" + parts.slice(0, index + 1).join("/") })),
  ];
  return (
    <section id="project-folder-picker" className="project-folder-picker" aria-labelledby="project-folder-picker-title" onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
    }}>
      <header>
        <h3 id="project-folder-picker-title">{t("پوشهٔ پروژه را پیدا کن", "Find your project folder")}</h3>
        <button type="button" ref={closeButton} className="icon-button" onClick={onClose} aria-label={t("بستن مرور پوشه‌ها", "Close folder browser")}><X size={17} /></button>
      </header>
      <div className="project-folder-shortcuts">
        <button type="button" className="secondary-button" onClick={() => navigate(listing?.rootPath ?? "/")}><HardDrive size={15} />{t("ریشهٔ سیستم", "System root")}</button>
        <button type="button" className="secondary-button" disabled={!listing} onClick={() => navigate(listing?.homePath)}><House size={15} />{t("پوشهٔ شخصی", "Home folder")}</button>
        <button type="button" className="secondary-button" disabled={!listing?.parentPath} onClick={() => navigate(listing?.parentPath ?? undefined)}><ArrowUp size={15} />{t("پوشهٔ بالاتر", "Parent folder")}</button>
      </div>
      {listing && <nav className="project-folder-breadcrumbs" aria-label={t("مسیر فعلی پوشه", "Current folder path")} dir="ltr">
        <ol>{breadcrumbs.map((crumb, index) => <li key={crumb.path}>
          {index > 0 && <ChevronRight size={12} aria-hidden="true" />}
          <button type="button" onClick={() => navigate(crumb.path)} aria-current={crumb.path === listing.path ? "location" : undefined}>{crumb.name}</button>
        </li>)}</ol>
      </nav>}
      <div className="project-folder-filter">
        <Search size={16} aria-hidden="true" />
        <label className="sr-only" htmlFor="project-folder-search">{t("جستجوی نام پوشه در این مسیر", "Find a folder in this location")}</label>
        <input id="project-folder-search" type="search" maxLength={255} value={query} onChange={(event) => { setLoading(true); setQuery(event.target.value); }} placeholder={t("نام پوشه را جستجو کن…", "Search folder names…")} />
      </div>
      <label className="project-folder-hidden"><input type="checkbox" checked={showHidden} onChange={(event) => { setLoading(true); setShowHidden(event.target.checked); }} />{t("نمایش پوشه‌های مخفی", "Show hidden folders")}</label>
      {error && <div className="storage-notice" role="alert"><p>{error}</p>{location.path && <code dir="ltr">{location.path}</code>}<button type="button" className="secondary-button" onClick={() => navigate(location.path)}>{t("تلاش دوباره", "Retry")}</button></div>}
      <div className="project-folder-results" aria-busy={loading}>
        {loading ? <p role="status"><LoaderCircle size={17} className="spin" />{t("دریافت پوشه‌ها…", "Loading folders…")}</p> : !error && listing && <>
          {!listing.folders.length && <p role="status">{query ? t("پوشه‌ای با این نام پیدا نشد.", "No matching folders found.") : t("این مسیر پوشهٔ دیگری ندارد.", "There are no subfolders here.")}</p>}
          <ul>{listing.folders.map((folder) => <li key={folder.path}>
            <button type="button" onClick={() => navigate(folder.path)}><Folder size={18} /><span dir="auto">{folder.name}</span><ChevronRight size={14} className="project-folder-enter" /></button>
          </li>)}</ul>
        </>}
      </div>
      {listing?.truncated && !loading && !error && <p className="field-hint">{t("فهرست محدود شده است. نام پوشه را جستجو کن یا مسیر کامل را در فیلد مسیر وارد کن.", "This list is limited. Search a folder name or enter its full path in the path field.")}</p>}
      <footer>
        <div><small>{t("پوشهٔ انتخاب‌شده", "Selected folder")}</small><code dir="ltr">{listing?.path ?? "…"}</code></div>
        <button type="button" className="primary-button" disabled={loading || !!error || !listing || listing.path === listing.rootPath} onClick={() => { if (listing) onSelect(listing.path); }}><Folder size={16} />{t("انتخاب این پوشه", "Select this folder")}</button>
      </footer>
      {!loading && !error && listing && <p className="project-folder-count" role="status">{t("تعداد پوشه‌ها: ", "Folders: ") + number(listing.folders.length)}</p>}
    </section>
  );
}
