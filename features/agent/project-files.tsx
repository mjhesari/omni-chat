"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, FileCode2, Folder, Search } from "lucide-react";
import { PROTOCOL, type TreeEntry } from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";

export function ProjectFiles({ workspaceId, refreshKey }: { workspaceId: string; refreshKey: number }) {
  const { t } = useI18n(), message = useAgentError();
  const router = useRouter();
  const [entries, setEntries] = useState<TreeEntry[]>([]);
  const [directory, setDirectory] = useState("");
  const [file, setFile] = useState<{ path: string; content: string } | null>(null);
  const [filePath, setFilePath] = useState("");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<{ path: string; line: number; text: string }[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const search = useRef<AbortController | null>(null);
  useEffect(() => {
    const c = new AbortController();
    void Promise.all([agentAdapter.tree(workspaceId, directory, c.signal), filePath ? agentAdapter.file(workspaceId, filePath, c.signal) : Promise.resolve(null)])
      .then(([tree, preview]) => { if (!c.signal.aborted) { setEntries(tree); setFile(preview); setError(""); } })
      .catch((e) => { if (!c.signal.aborted) { setFile(null); setError(message(e)); } });
    return () => c.abort();
  }, [workspaceId, directory, filePath, refreshKey, message]);
  useEffect(() => () => search.current?.abort(), []);
  return (
    <div className="project-file-browser">
      <button className="secondary-button" disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          const receipt = await agentAdapter.command({ protocol: PROTOCOL, commandId: crypto.randomUUID(), workspaceId, body: { type: "task.start", mode: "inspect" } }, AbortSignal.timeout(15000));
          router.push("/agent/" + receipt.taskId);
        } catch (e) { setError(message(e)); } finally { setBusy(false); }
      }}>{t("بررسی ساختار پروژه", "Inspect project structure")}</button>
      {error && <p role="alert" className="storage-notice">{error}</p>}
      <form className="project-file-search" onSubmit={(event) => {
        event.preventDefault(); search.current?.abort(); const c = new AbortController(); search.current = c; setBusy(true);
        void agentAdapter.search(workspaceId, query.trim(), c.signal).then((result) => { if (!c.signal.aborted) { setMatches(result.matches); setTruncated(result.truncated); } }).catch((e) => { if (!c.signal.aborted) setError(message(e)); }).finally(() => { if (!c.signal.aborted) setBusy(false); });
      }}>
        <label className="sr-only" htmlFor="project-code-search">{t("جستجو در کد", "Search code")}</label>
        <input id="project-code-search" maxLength={120} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("جستجو در کد…", "Search code…")} />
        <button className="icon-button" disabled={busy || !query.trim()} aria-label={t("جستجو", "Search")}><Search size={16} /></button>
      </form>
      <div className="project-file-location"><code dir="ltr">/{directory}</code><button className="icon-button" disabled={!directory && matches === null && !filePath} aria-label={t("پوشهٔ بالاتر", "Parent folder")} onClick={() => { setDirectory(directory.split("/").slice(0, -1).join("/")); setFilePath(""); setMatches(null); }}><ArrowUp size={15} /></button></div>
      <ul className="project-file-list">{(matches ?? entries).map((entry) => <li key={"line" in entry ? entry.path + ":" + entry.line : entry.path}><button onClick={() => {
        if ("kind" in entry && entry.kind === "directory") { setDirectory(entry.path); setFilePath(""); setMatches(null); }
        else setFilePath(entry.path);
      }}>{"kind" in entry && entry.kind === "directory" ? <Folder size={16} /> : <FileCode2 size={16} />}<span dir="auto">{"name" in entry ? entry.name : entry.path + ":" + entry.line}</span></button></li>)}</ul>
      {matches?.length === 0 && <p>{t("نتیجه‌ای پیدا نشد.", "No matches found.")}</p>}
      {matches && truncated && <p className="field-hint">{t("بخشی از نتایج نمایش داده شده است.", "Showing a limited set of matches.")}</p>}
      {file && <section className="project-file-preview"><h3 dir="ltr">{file.path}</h3><pre dir="ltr" tabIndex={0}>{file.content}</pre></section>}
    </div>
  );
}
