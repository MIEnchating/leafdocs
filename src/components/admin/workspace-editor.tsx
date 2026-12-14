import { Button } from "@/components/ui/button";
import dynamic from "next/dynamic";
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { DocumentIcon } from "@/components/document-icon";
import { ArrowUp, ListBullets } from "@phosphor-icons/react/dist/ssr";
import { BookOpen, CalendarDays, Clock3, CircleAlert, History, Plus, Settings2 } from "@/components/icons";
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
  loadFailed, action, settingsOpen, edit, editContent, setError,
  changePendingUploads, onToggleSettings, onRetry, openHistory, createDocument,
}: Props) {
  const selectedHeading = useRef<number | null>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const disabled = action || loading || loadFailed;

  const resizeTitle = useCallback(() => {
    const title = titleRef.current;
    if (title) { title.style.height = "auto"; title.style.height = `${title.scrollHeight}px`; }
  }, []);
  useLayoutEffect(resizeTitle, [document?.title, loading, resizeTitle]);
  useEffect(() => {
    const observer = new ResizeObserver(resizeTitle);
    if (titleRef.current?.parentElement) observer.observe(titleRef.current.parentElement);
    const fonts = window.document.fonts;
    fonts.addEventListener("loadingdone", resizeTitle);
    window.addEventListener("resize", resizeTitle);
    return () => {
      observer.disconnect();
      fonts.removeEventListener("loadingdone", resizeTitle);
      window.removeEventListener("resize", resizeTitle);
    };
  }, [resizeTitle, !!document]);

  const excludedParents = useMemo(() => descendantIds(treeIndex, document?.id), [treeIndex, document?.id]);
  const deferredContent = useDeferredValue(document?.content);
  const outline = useMemo(() => deferredContent ? documentOutline(deferredContent) : [], [deferredContent]);
  const wordCount = useMemo(() => textContent(deferredContent).replace(/\s/g, "").length, [deferredContent]);
  const [activeHeading, setActiveHeading] = useState(0);
  const headings = useCallback(() => {
    // Imported documents may lack block IDs until BlockNote normalizes the draft.
    const nodes = scrollRef.current?.querySelectorAll('.bn-editor .bn-block-content[data-content-type="heading"]');
    return Array.from(nodes ?? []).filter(node => node.textContent?.trim());
  }, [scrollRef]);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll || !outline.length) return;
    const update = () => {
      const top = scroll.getBoundingClientRect().top + 96;
      const bottom = scroll.scrollTop > 0 && scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 1;
      const nodes = headings();
      // Several anchors can share the same scroll position near the end of a short page.
      const selected = selectedHeading.current;
      if (selected !== null && nodes[selected]) {
        const target = nodes[selected].getBoundingClientRect().top;
        if ((bottom || scroll.scrollHeight === scroll.clientHeight) && target >= top - 32) {
          setActiveHeading(selected);
          return;
        }
      }
      let index = 0;
      while (index + 1 < nodes.length && (bottom || nodes[index + 1].getBoundingClientRect().top <= top)) index++;
      setActiveHeading(index);
    };
    update();
    scroll.addEventListener("scroll", update);
    const observer = new ResizeObserver(update);
    if (scroll.firstElementChild) observer.observe(scroll.firstElementChild);
    return () => { scroll.removeEventListener("scroll", update); observer.disconnect(); };
  }, [scrollRef, outline, headings]);

  useEffect(() => {
    selectedHeading.current = null;
    setActiveHeading(0);
  }, [editorKey]);

  function scrollBehavior() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
  }
  const outlineLinks = outline.map((item, index) => (
    <button key={item.id} type="button" aria-current={activeHeading === index ? "location" : undefined}
      style={{ paddingInlineStart: 12 + 12 * Math.min(4, item.depth) }}
      onClick={() => {
        selectedHeading.current = index;
        setActiveHeading(index);
        headings()[index]?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      }}>
      {item.title}
    </button>
  ));
  const parentOptions = useMemo(() => documents.filter(item => !excludedParents.has(item.id)).map(item => ({
    value: item.id,
    label: item.title,
    icon: <DocumentIcon icon={item.icon} />,
  })), [documents, excludedParents]);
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
          <div className="editor-info">
            <div className="editor-document-meta">
              <time dateTime={document.updatedAt}><CalendarDays size={15} />更新于 {friendlyDate(document.updatedAt)}</time>
            </div>
            <div className="editor-submeta">
              <Button variant="ghost" size="sm" disabled={disabled} className={settingsOpen ? "is-selected" : ""} aria-expanded={settingsOpen} onClick={onToggleSettings}>
                <Settings2 size={15} /> 页面设置
              </Button>
              <Button variant="ghost" size="sm" disabled={disabled} onClick={() => void openHistory()}><History size={15} /> 历史版本</Button>
            </div>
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
        {outline.length > 0 && <nav className="editor-outline" aria-label="本页内容">
          <span><ListBullets size={17} />本页内容</span>
          {outlineLinks}
          <button type="button" className="outline-top" onClick={() => {
            selectedHeading.current = null;
            setActiveHeading(0);
            scrollRef.current?.scrollTo({ top: 0, behavior: scrollBehavior() });
          }}><ArrowUp size={15} />返回顶部</button>
        </nav>}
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
    {document && <footer className="admin-statusbar">
      <span>{wordCount.toLocaleString()} 字</span>
      {wordCount > 0 && <span><Clock3 size={14} />约 {Math.ceil(wordCount / 400)} 分钟阅读</span>}
      <span>版本 {document.version}</span>
    </footer>}
  </>;
}
