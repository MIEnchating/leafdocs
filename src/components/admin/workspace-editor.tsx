import dynamic from "next/dynamic";
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { DocumentIcon } from "@/components/document-icon";
import { BookOpen, CircleAlert, History, Plus, Settings2 } from "@/components/icons";
import { LoadingPlaceholder } from "@/components/loading-placeholder";
import { IconPicker } from "@/components/ui/icon-picker";
import { Collapsible, MotionRegion } from "@/components/ui/motion-region";
import { Select } from "@/components/ui/select";
import { descendantIds, type indexDocumentTree } from "@/lib/document-tree";
import { documentOutline } from "@/lib/document-outline";
import type { DocumentDetail, DocumentSummary } from "@/lib/types";
import type { DraftChanges } from "./use-document-draft";
import { friendlyDate } from "./document-date";

const BlockEditor = dynamic(() => import("./block-editor"), {
  ssr: false,
  loading: () => <LoadingPlaceholder compact label="正在准备编辑器…" />,
});

function textContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(textContent).join("");
  if (value && typeof value === "object") {
    const node = value as { text?: string; content?: unknown; children?: unknown; rows?: unknown; cells?: unknown };
    return (node.text || textContent(node.content)) + textContent(node.children) + textContent(node.rows) + textContent(node.cells);
  }
  return "";
}

type Props = {
  document: DocumentDetail | null;
  documents: DocumentSummary[];
  treeIndex: ReturnType<typeof indexDocumentTree<DocumentSummary>>;
  scrollRef: RefObject<HTMLDivElement | null>;
  editorKey: number;
  loading: boolean;
  navigating: boolean;
  loadFailed: boolean;
  action: boolean;
  publishedClean: boolean;
  settingsOpen: boolean;
  edit: (patch: DraftChanges) => void;
  editContent: (content: unknown[]) => void;
  setError: (message: string) => void;
  changePendingUploads: (change: number) => void;
  onToggleSettings: () => void;
  onRetry: () => void;
  openHistory: () => Promise<void>;
  createDocument: () => Promise<void>;
};

export function WorkspaceEditor({
  document, documents, treeIndex, scrollRef, editorKey, loading, navigating,
  loadFailed, action, publishedClean, settingsOpen, edit, editContent, setError,
  changePendingUploads, onToggleSettings, onRetry, openHistory, createDocument,
}: Props) {
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const disabled = action || loading || loadFailed;

  const resizeTitle = useCallback(() => {
    const title = titleRef.current;
    if (title) { title.style.height = "auto"; title.style.height = `${title.scrollHeight}px`; }
  }, []);
  useLayoutEffect(resizeTitle, [document?.title, loading, resizeTitle]);
  useEffect(() => {
    const fonts = window.document.fonts;
    fonts.addEventListener("loadingdone", resizeTitle);
    window.addEventListener("resize", resizeTitle);
    return () => {
      fonts.removeEventListener("loadingdone", resizeTitle);
      window.removeEventListener("resize", resizeTitle);
    };
  }, [resizeTitle]);

  const excludedParents = useMemo(() => descendantIds(treeIndex, document?.id), [treeIndex, document?.id]);
  const deferredContent = useDeferredValue(document?.content);
  const outline = useMemo(() => deferredContent ? documentOutline(deferredContent) : [], [deferredContent]);
  const wordCount = useMemo(() => textContent(deferredContent).replace(/\s/g, "").length.toLocaleString(), [deferredContent]);
  function goToHeading(id: string) {
    const target = scrollRef.current?.querySelector(`[data-id="${CSS.escape(id)}"]`);
    target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  }

  const outlineLinks = outline.map(item => (
    <button key={item.id} type="button" style={{ paddingInlineStart: 9 + 12 * Math.min(4, item.depth) }} onClick={() => goToHeading(item.id)}>
      {item.title}
    </button>
  ));
  const parentOptions = useMemo(() => documents.filter(item => !excludedParents.has(item.id)).map(item => ({
    value: item.id,
    label: item.title,
    icon: <DocumentIcon icon={item.icon} />,
  })), [documents, excludedParents]);
  const publicationLabel = document?.publishedAt
    ? (publishedClean ? "已发布" : "有更新待发布")
    : "草稿";

  return <>
    <div className="admin-editor-scroll" ref={scrollRef} aria-busy={loading || navigating}>
      {document ? <>
        <MotionRegion motionKey={document.id} className="editor-paper">
          <div className="editor-title-row">
            <IconPicker value={document.icon} onChange={icon => edit({ icon })} disabled={disabled} />
            <textarea
              ref={titleRef} rows={1} className="editor-title" aria-label="文档标题"
              placeholder="未命名文档" value={document.title}
              onChange={event => edit({ title: event.target.value.replace(/[\r\n]/g, " ") })}
              disabled={disabled} maxLength={160}
            />
          </div>
          <div className="editor-document-meta">
            <span className={`admin-publication-badge ${document.publishedAt ? "is-published" : ""}`}><span />{publicationLabel}</span>
            <span>更新于 {friendlyDate(document.updatedAt)}</span>
          </div>
          <div className="editor-submeta">
            <button disabled={disabled} className={settingsOpen ? "is-selected" : ""} aria-expanded={settingsOpen} onClick={onToggleSettings}>
              <Settings2 size={13} /> 页面设置
            </button>
            <button disabled={disabled} onClick={() => void openHistory()}><History size={13} /> 历史版本</button>
          </div>
          <Collapsible open={settingsOpen}>
            <div className="editor-settings">
              <label>
                访问路径
                <span className="slug-input">
                  <span>/docs/</span>
                  <input name="slug" autoComplete="off" autoCapitalize="none" spellCheck={false} value={document.slug} onChange={event => edit({ slug: event.target.value })} disabled={disabled} aria-label="访问路径" />
                </span>
              </label>
              <label>
                所属目录
                <Select
                  label="所属目录" value={document.parentId ?? "root"} disabled={disabled}
                  onChange={value => edit({ parentId: value === "root" ? null : value })}
                  options={[{ value: "root", label: "知识库（顶层）" }, ...parentOptions]}
                />
              </label>
            </div>
          </Collapsible>
          {outline.length > 0 && <details className="editor-mobile-outline">
            <summary>本页内容</summary>
            <nav aria-label="本页内容">{outlineLinks}</nav>
          </details>}
          <div className={`admin-block-editor ${action ? "is-busy" : ""}`} aria-busy={action || loading}>
            <BlockEditor
              key={`${document.id}-${editorKey}`} content={document.content}
              onChange={editContent} onError={setError} onUploadChange={changePendingUploads} editable={!disabled}
            />
          </div>
        </MotionRegion>
        {outline.length > 0 && <nav className="editor-outline" aria-label="本页内容"><span>本页内容</span>{outlineLinks}</nav>}
      </> : loading ? (
        <div className="editor-paper"><LoadingPlaceholder label="正在打开文档…" /></div>
      ) : loadFailed ? (
        <div className="admin-empty">
          <CircleAlert size={32} /><h1>文档未能加载</h1><p>请检查连接后重试。</p>
          <button className="admin-button" onClick={onRetry}>重新加载文档</button>
        </div>
      ) : (
        <div className="admin-empty">
          <BookOpen size={32} /><h1>创建第一篇文档</h1>
          <button className="admin-button admin-button-primary" disabled={action} onClick={() => void createDocument()}><Plus size={16} /> 新建文档</button>
        </div>
      )}
    </div>
    {document && <footer className="admin-statusbar"><span>{wordCount} 字</span><span>版本 {document.version}</span></footer>}
  </>;
}
