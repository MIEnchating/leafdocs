import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { DocumentDetail, DocumentSummary } from "@/lib/types";
import { api, ApiError } from "./workspace-api";

export type SaveStatus = "saved" | "dirty" | "saving" | "error" | "conflict";
const draftFields = ["title", "slug", "icon", "content", "parentId", "position"] as const;
export type DraftChanges = Partial<Pick<DocumentDetail, typeof draftFields[number]>>;

export function useDocumentDraft({
  updateSummary, actionRef, action, loading,
}: {
  updateSummary: (value: DocumentSummary) => void;
  actionRef: RefObject<boolean>;
  action: boolean;
  loading: boolean;
}) {
  const [document, setDocument] = useState<DocumentDetail | null>(null);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState("");
  const [authExpired, setAuthExpired] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [pendingUploads, setPendingUploads] = useState(0);
  const changePendingUploads = useCallback((change: number) => setPendingUploads(count => count + change), []);
  const documentRef = useRef<DocumentDetail | null>(null);
  const savedDocumentRef = useRef<DocumentDetail | null>(null);
  const changeSeq = useRef(0);
  const savedSeq = useRef(0);
  const conflict = useRef(false);
  const savePromise = useRef<Promise<void> | null>(null);

  const adoptDocument = useCallback((value: DocumentDetail | null, resetEditor = true) => {
    documentRef.current = value;
    savedDocumentRef.current = value;
    changeSeq.current = 0;
    savedSeq.current = 0;
    conflict.current = false;
    setDocument(value);
    setStatus("saved");
    setError("");
    setAuthExpired(false);
    if (resetEditor) setEditorKey(previous => previous + 1);
    if (value) updateSummary(value);
  }, [updateSummary]);

  const flush = useCallback(async (): Promise<void> => {
    if (savePromise.current) return savePromise.current;
    if (conflict.current) throw new Error("文档已在其他窗口更新。请保留你的修改，重新载入前确认内容。");
    const save = async () => {
      try {
        while (documentRef.current && changeSeq.current !== savedSeq.current) {
          const snapshot = documentRef.current;
          const sequence = changeSeq.current;
          setStatus("saving");
          // Metadata edits should not serialize and upload the entire document again.
          const changes = Object.fromEntries(draftFields.filter(key => snapshot[key] !== savedDocumentRef.current?.[key]).map(key => [key, snapshot[key]]));
          const result = await api<DocumentDetail>(`/api/documents/${snapshot.id}`, "PATCH", { version: snapshot.version, ...changes });
          const latest = documentRef.current;
          if (!latest || latest.id !== snapshot.id) return;
          const merged = { ...latest, version: result.version, updatedAt: result.updatedAt, publishedAt: result.publishedAt, publishedVersion: result.publishedVersion };
          documentRef.current = merged;
          savedDocumentRef.current = snapshot;
          savedSeq.current = sequence;
          setDocument(merged);
          updateSummary(merged);
        }
        setStatus("saved");
        setError("");
        setAuthExpired(false);
      } catch (caught) {
        const isConflict = caught instanceof ApiError && caught.status === 409;
        conflict.current = isConflict;
        setStatus(isConflict ? "conflict" : "error");
        const expired = caught instanceof ApiError && caught.status === 401;
        setAuthExpired(expired);
        setError(isConflict ? "这篇文档已在其他窗口更新。你的修改仍在当前页面，请复制保留后重新载入。" : expired ? "登录已过期。请在新标签页登录，再返回这里重试保存。" : caught instanceof Error ? caught.message : "保存失败，你的修改仍保留在当前页面。");
        throw caught;
      }
    };
    const pending = save();
    savePromise.current = pending;
    try { await pending; } finally { savePromise.current = null; }
  }, [updateSummary]);

  useEffect(() => {
    if (action || loading || changeSeq.current === savedSeq.current || conflict.current || status === "error") return;
    const timer = setTimeout(() => { void flush().catch(() => {}); }, 800);
    return () => clearTimeout(timer);
  }, [document, flush, status, action, loading]);

  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (pendingUploads > 0 || changeSeq.current !== savedSeq.current) { event.preventDefault(); }
    }
    function keyboard(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); void flush().catch(() => {}); }
    }
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("keydown", keyboard);
    return () => { window.removeEventListener("beforeunload", beforeUnload); window.removeEventListener("keydown", keyboard); };
  }, [flush, pendingUploads]);

  const edit = useCallback((patch: DraftChanges) => {
    if (!documentRef.current || actionRef.current) return;
    if (Object.entries(patch).every(([key, value]) => documentRef.current![key as keyof DocumentDetail] === value)) return;
    const next = { ...documentRef.current, ...patch };
    documentRef.current = next;
    changeSeq.current += 1;
    setDocument(next);
    if (Object.keys(patch).some(key => key !== "content")) updateSummary(next);
    if (!conflict.current) { setStatus(previous => previous === "error" ? "error" : "dirty"); }
  }, [updateSummary]);
  const editContent = useCallback((content: unknown[]) => edit({ content }), [edit]);

  async function exportDraft() {
    const current = documentRef.current;
    if (!current) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(current, null, 2)], { type: "application/json" }));
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = `${current.slug || "document"}-draft.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const waitForSave = () => savePromise.current?.catch(() => {});

  return {
    document, documentRef, editorKey, status, error, setError, authExpired,
    pendingUploads, changePendingUploads, adoptDocument, edit, editContent,
    flush, waitForSave, exportDraft,
  };
}
