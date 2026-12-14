"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import { Check, CircleAlert, X } from "@/components/icons";
import { useConfirm } from "@/components/ui/confirm-provider";
import { WorkspaceDirectory } from "./workspace-directory";
import { WorkspaceEditor } from "./workspace-editor";
import { DraftPreviewDialog, DocumentHistoryDialog } from "./workspace-dialogs";
import { WorkspaceToolbar } from "./workspace-toolbar";
import { api } from "./workspace-api";
import { useDocumentDraft } from "./use-document-draft";
import { SiteSettingsDialog } from "./site-settings-dialog";
import { indexDocumentTree } from "@/lib/document-tree";
import type { DocumentDetail, DocumentSummary, RevisionSummary } from "@/lib/types";
import type { DocumentArchive, ImportResult } from "@/lib/transfer";

const TransferDialog = dynamic(() => import("./transfer-dialog"), { ssr: false });

export default function AdminWorkspace() {
  const params = useParams<{ document?: string[] }>();
  const initialId = params.document?.[0];
  const router = useRouter();
  const confirm = useConfirm();
  const [siteSettingsOpen, setSiteSettingsOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [operation, setAction] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const action = operation || navigating;
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [preview, setPreview] = useState<DocumentDetail | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [revisions, setRevisions] = useState<RevisionSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const requestSequence = useRef(0);
  const actionRef = useRef(false);
  const historySequence = useRef(0);
  const listRef = useRef<DocumentSummary[] | null>(null);
  const navigationRequest = useRef<{ id: string; promise: Promise<DocumentDetail> } | null>(null);

  useEffect(() => {
    if (!focusMode) return;
    function exit(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (window.document.querySelector('dialog[open], [role="menu"], [role="listbox"], .ui-popover')) return;
      setFocusMode(false);
    }
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [focusMode]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 641px)");
    const close = () => { if (desktop.matches) setSidebarOpen(false); };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  const updateSummary = useCallback((value: DocumentSummary) => {
    const { id, title, slug, icon, parentId, position, version, publishedAt, publishedVersion, updatedAt } = value;
    const summary = { id, title, slug, icon, parentId, position, version, publishedAt, publishedVersion, updatedAt };
    setDocuments(previous => {
      const next = previous.some(item => item.id === id) ? previous.map(item => item.id === id ? summary : item) : [...previous, summary];
      listRef.current = next;
      return next;
    });
  }, []);

  const {
    document, documentRef, editorKey, status, error, setError, authExpired,
    pendingUploads, changePendingUploads, adoptDocument, edit, editContent,
    flush, waitForSave, exportDraft,
  } = useDocumentDraft({ updateSummary, actionRef, action, loading });

  useEffect(() => {
    const sequence = ++requestSequence.current;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadFailed(false);
      setError("");
      try {
        // A same-document reload must read the version produced by the pending save.
        if (!initialId || initialId === documentRef.current?.id) await flush();
        const pending = navigationRequest.current;
        const [list, selectedDetail] = await Promise.all([
          listRef.current ?? api<DocumentSummary[]>("/api/documents"),
          initialId ? pending?.id === initialId ? pending.promise : api<DocumentDetail>(`/api/documents/${initialId}`) : null,
          flush(),
        ]);
        const detail = selectedDetail ?? (list[0] ? await api<DocumentDetail>(`/api/documents/${list[0].id}`) : null);
        if (cancelled || sequence !== requestSequence.current) return;
        setDocuments(list);
        listRef.current = list;
        adoptDocument(detail);
        setSettingsOpen(false);
        setHistoryOpen(false);
        scrollRef.current?.scrollTo(0, 0);
      } catch (caught) {
        if (!cancelled) { setLoadFailed(true); setError(caught instanceof Error ? caught.message : "无法载入文档"); }
      } finally {
        if (!cancelled) {
          setLoading(false);
          if (!navigationRequest.current || navigationRequest.current.id === initialId) {
            navigationRequest.current = null;
            setOpeningId(null);
          }
        }
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [initialId, adoptDocument, documentRef, flush, loadAttempt, setError]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function run(work: () => Promise<void>) {
    if (actionRef.current) return;
    if (pendingUploads > 0) {
      setNotice("文件正在上传，请等上传完成。");
      return;
    }
    actionRef.current = true;
    setAction(true);
    setMoreOpen(false);
    try { await flush(); await work(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "操作失败，请重试"); }
    finally { actionRef.current = false; setAction(false); }
  }

  function navigate(path: string) {
    if (actionRef.current) return;
    if (pendingUploads > 0) {
      setNotice("文件正在上传，请等上传完成。");
      return;
    }
    const targetId = path.startsWith("/admin/") ? path.slice("/admin/".length) : null;
    if (targetId && targetId === initialId && loading) return;
    if (targetId && targetId === documentRef.current?.id && !loading && !navigating && !loadFailed) {
      setSidebarOpen(false);
      return;
    }
    if (targetId && targetId === initialId && loadFailed) {
      setSidebarOpen(false);
      setLoadAttempt(value => value + 1);
      return;
    }
    // Fetch the destination while saving the current draft and resolving its route.
    if (targetId) {
      const promise = api<DocumentDetail>(`/api/documents/${targetId}`);
      void promise.catch(() => {});
      setOpeningId(targetId);
      navigationRequest.current = { id: targetId, promise };
    }
    let started = false;
    void run(async () => {
      setSidebarOpen(false);
      startNavigation(() => router.push(path));
      started = true;
    }).finally(() => {
      if (!started) {
        navigationRequest.current = null;
        setOpeningId(null);
      }
    });
  }

  async function createDocument(parentId: string | null = null) {
    await run(async () => {
      const result = await api<DocumentDetail>("/api/documents", "POST", { title: "未命名文档", parentId });
      updateSummary(result);
      if (parentId) setCollapsed(previous => { const next = new Set(previous); next.delete(parentId); return next; });
      navigationRequest.current = { id: result.id, promise: Promise.resolve(result) };
      startNavigation(() => router.push(`/admin/${result.id}`));
      setSidebarOpen(false);
      setNotice("新文档已创建，开始写作吧");
    });
  }

  async function publish() {
    await run(async () => {
      const current = documentRef.current!;
      const result = await api<DocumentDetail>(`/api/documents/${current.id}/publish`, "POST", { version: current.version });
      adoptDocument(result, false);
      setNotice("文档已发布，读者现在可以看到最新内容");
    });
  }

  async function openPreview() {
    await run(async () => { setPreview(documentRef.current); });
  }

  async function openHistory() {
    const id = documentRef.current?.id;
    if (!id) return;
    const sequence = ++historySequence.current;
    setMoreOpen(false);
    setHistoryOpen(true);
    setHistoryLoading(true);
    setRevisions([]);
    try { const result = await api<RevisionSummary[]>(`/api/documents/${id}/revisions`); if (historySequence.current === sequence && documentRef.current?.id === id) setRevisions(result); }
    catch (caught) { if (historySequence.current === sequence) setError(caught instanceof Error ? caught.message : "无法加载历史版本"); }
    finally { if (historySequence.current === sequence) setHistoryLoading(false); }
  }

  async function restore(revision: RevisionSummary) {
    if (!await confirm({ title: "恢复历史版本？", description: `将「${revision.title}」的版本 ${revision.version} 恢复为草稿。公开文档在重新发布后更新。`, confirmLabel: "恢复草稿" })) return;
    await run(async () => {
      const current = documentRef.current!;
      adoptDocument(await api<DocumentDetail>(`/api/documents/${current.id}/restore`, "POST", { revisionId: revision.id, version: current.version }));
      setHistoryOpen(false);
      setNotice("历史版本已恢复为草稿，确认后可重新发布");
    });
  }

  async function unpublish() {
    if (!await confirm({ title: "撤下文档？", description: "访客将无法访问这篇文档，草稿仍保留在工作台。", confirmLabel: "撤下发布", danger: true })) return;
    await run(async () => {
      adoptDocument(await api<DocumentDetail>(`/api/documents/${documentRef.current!.id}/unpublish`, "POST"), false);
      setNotice("文档已撤下，草稿已保留");
    });
  }

  async function removeDocument() {
    const current = documentRef.current!;
    if (!await confirm({ title: "删除文档？", description: `「${current.title}」及其历史版本将被删除。${current.publishedAt ? "公开页面也将移除。" : ""}此操作不可撤销。`, confirmLabel: "删除文档", danger: true })) return;
    await run(async () => {
      await api(`/api/documents/${current.id}`, "DELETE");
      const remaining = documents.filter(item => item.id !== current.id);
      setDocuments(remaining);
      listRef.current = remaining;
      adoptDocument(null);
      if (initialId) router.push(remaining.length ? `/admin/${remaining[0].id}` : "/admin");
      else if (remaining.length) router.push(`/admin/${remaining[0].id}`);
      setNotice("文档已删除");
    });
  }

  async function reloadDocument() {
    if (!await confirm({ title: "重新载入文档？", description: "尚未保存的修改将被放弃。请先下载草稿或复制需要保留的内容。", confirmLabel: "重新载入" })) return;
    if (actionRef.current) return;
    actionRef.current = true;
    setAction(true);
    try { await waitForSave(); adoptDocument(await api<DocumentDetail>(`/api/documents/${documentRef.current!.id}`)); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "重新载入失败"); }
    finally { actionRef.current = false; setAction(false); }
  }

  async function transfer(work: () => Promise<void>) {
    if (pendingUploads > 0) throw new Error("文件正在上传，请等上传完成。");
    if (actionRef.current) throw new Error("正在处理其他操作，请稍后重试。");
    actionRef.current = true; setAction(true);
    try { await flush(); await work(); }
    finally { actionRef.current = false; setAction(false); }
  }

  async function importArchive(archive: DocumentArchive) {
    await transfer(async () => {
      const result = await api<ImportResult>("/api/documents/import", "POST", archive);
      listRef.current = null;
      setTransferOpen(false); setSidebarOpen(false);
      setNotice(`已导入 ${result.count} 篇草稿${result.renamed ? `，${result.renamed} 个重名路径已调整` : ""}`);
      startNavigation(() => router.push(`/admin/${result.firstId}`));
    });
  }

  async function exportArchive(scope: "current" | "all", format: "json" | "markdown") {
    await transfer(async () => {
      const { downloadFile, downloadMarkdown } = await import("./document-transfer");
      const current = documentRef.current;
      if (scope === "current" && !current) throw new Error("请先打开一篇文档。");
      if (format === "markdown") { await downloadMarkdown(current!); return; }
      const archive = await api<DocumentArchive>(`/api/documents/export${scope === "current" ? `?id=${encodeURIComponent(current!.id)}` : ""}`);
      downloadFile(scope === "current" ? `${current!.slug}.json` : "leafdocs-documents.json", JSON.stringify(archive), "application/json");
    });
  }

  const treeIndex = useMemo(() => indexDocumentTree(documents), [documents]);
  const publishedClean = !!document?.publishedAt && document.publishedVersion === document.version && status === "saved";
  const uploading = pendingUploads > 0;

  const closeSidebar = () => setSidebarOpen(false);
  const retryLoad = () => setLoadAttempt(value => value + 1);
  const toggleSettings = () => setSettingsOpen(value => !value);
  const reveal = useCallback((parentId: string | null) => {
    setCollapsed(previous => {
      if (!previous.size) return previous;
      const next = new Set(previous);
      const visited = new Set<string>();
      let id = parentId;
      while (id && !visited.has(id)) {
        visited.add(id);
        next.delete(id);
        id = listRef.current?.find(item => item.id === id)?.parentId ?? null;
      }
      return next.size === previous.size ? previous : next;
    });
  }, []);
  const directoryProps = {
    documents, treeIndex, activeId: document?.id, openingId: openingId ?? (loading ? initialId : undefined),
    activeDirty: status !== "saved", action, loading, collapsed, sidebarOpen,
    reveal,
    toggleAll: (collapse: boolean) => setCollapsed(collapse ? new Set(documents.filter(item => treeIndex.has(item.id)).map(item => item.id)) : new Set()),
    toggleBranch: (id: string) => setCollapsed(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    }),
    navigate, prefetch: (path: string) => router.prefetch(path), createDocument,
    onClose: closeSidebar,
    onTransfer: () => { closeSidebar(); setTransferOpen(true); },
    onSettings: () => { closeSidebar(); setSiteSettingsOpen(true); },
    onLogout: () => void run(async () => {
      await api("/api/auth/logout", "POST");
      router.push("/login");
      router.refresh();
    }),
  };

  return (
    <div className="admin-workspace" data-focus={focusMode} data-sidebar-hidden={sidebarHidden || focusMode}>
      <WorkspaceDirectory {...directoryProps} />

      <main className="admin-main">
        <WorkspaceToolbar
          {...{ document, status, publishedClean, uploading, action, loading, navigating, loadFailed, moreOpen, setMoreOpen, openPreview, publish, unpublish, removeDocument }}
          focusMode={focusMode}
          onToggleFocus={() => setFocusMode(value => !value)}
          sidebarHidden={sidebarHidden}
          onToggleSidebar={() => setSidebarHidden(hidden => !hidden)}
          onOpenNavigation={() => setSidebarOpen(true)}
          parent={documents.find(item => item.id === document?.parentId)}
          navigate={navigate}
          onCreateChild={() => { if (document) void createDocument(document.id); }}
        />

        {error && <div className="admin-error-banner" role="alert">
          <CircleAlert size={17} /><span>{error}</span>
          {status === "conflict" ? <>
            <button onClick={() => void exportDraft()}>下载当前草稿</button>
            <button disabled={uploading} onClick={() => void reloadDocument()}>重新载入</button>
          </> : status === "error" ? <>
            {authExpired && <a href="/login" target="_blank" rel="noreferrer">重新登录</a>}
            <button onClick={() => void flush().catch(() => {})}>重试保存</button>
            <button onClick={() => void exportDraft()}>下载当前草稿</button>
          </> : loadFailed ? (
            <button onClick={retryLoad}>重试加载</button>
          ) : (
            <button aria-label="关闭提示" onClick={() => setError("")}><X size={15} /></button>
          )}
        </div>}

        <WorkspaceEditor
          {...{ document, documents, treeIndex, scrollRef, editorKey, loading, navigating, loadFailed, action,
            settingsOpen, edit, editContent, setError, changePendingUploads, openHistory, createDocument }}
          onToggleSettings={toggleSettings}
          onRetry={retryLoad}
        />
      </main>

      {notice && <div className="admin-toast" role="status"><Check size={16} />{notice}</div>}
      <SiteSettingsDialog open={siteSettingsOpen} onClose={() => setSiteSettingsOpen(false)} />
      {transferOpen && <TransferDialog currentTitle={document?.title} onClose={() => setTransferOpen(false)} onImport={importArchive} onExport={exportArchive} />}
      <DraftPreviewDialog preview={preview} onClose={() => setPreview(null)} />
      <DocumentHistoryDialog open={historyOpen} loading={historyLoading} revisions={revisions} action={action} onClose={() => setHistoryOpen(false)} restore={restore} />
    </div>
  );
}
