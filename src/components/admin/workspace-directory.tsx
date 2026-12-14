import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEffect, useRef, useState } from "react";
import { CaretDoubleDown, CaretDoubleUp } from "@phosphor-icons/react/dist/ssr";
import { SurfaceDialog } from "@/components/surface-dialog";
import { DocumentIcon } from "@/components/document-icon";
import { ArrowUpRight, ChevronDown, ChevronRight, FileText, LoaderCircle, LogOut, PanelLeftClose, Plus, Search, Settings2, X } from "@/components/icons";
import { useSiteSettings } from "@/components/site-provider";
import type { DocumentSummary } from "@/lib/types";
import type { indexDocumentTree } from "@/lib/document-tree";

type Props = {
  documents: DocumentSummary[];
  treeIndex: ReturnType<typeof indexDocumentTree<DocumentSummary>>;
  activeId?: string;
  openingId?: string;
  reveal: (parentId: string | null) => void;
  activeDirty: boolean;
  action: boolean;
  loading: boolean;
  sidebarOpen: boolean;
  collapsed: Set<string>;
  toggleAll: (collapse: boolean) => void;
  toggleBranch: (id: string) => void;
  navigate: (path: string) => void;
  prefetch: (path: string) => void;
  createDocument: (parentId?: string) => Promise<void>;
  onClose: () => void;
  onTransfer: () => void;
  onSettings: () => void;
  onLogout: () => void;
};

const filters = [
  ["all", "全部文档", "全部"],
  ["draft", "草稿", "草稿"],
  ["changed", "待发布更新", "待更新"],
  ["published", "已发布", "已发布"],
] as const;
type Filter = typeof filters[number][0];

export function WorkspaceDirectory({
  documents, treeIndex, activeId, openingId, reveal, activeDirty, action, loading, sidebarOpen, collapsed, toggleBranch, toggleAll,
  navigate, prefetch, createDocument, onClose, onTransfer, onSettings, onLogout,
}: Props) {
  const site = useSiteSettings();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const searchRef = sidebarOpen ? mobileSearchRef : desktopSearchRef;
  const [cursor, setCursor] = useState(0);
  const [focused, setFocused] = useState(false);
  const term = query.trim().toLowerCase();
  const searchTerm = term.match(/^(?:https?:\/\/[^/]+)?\/?docs\/([^/?#]+)/)?.[1] ?? term;
  const ownerId = documents.find(item => item.id === activeId)?.parentId;
  const filtered = !!searchTerm || filter !== "all";
  const branches = documents.filter(item => treeIndex.has(item.id));
  const allCollapsed = branches.every(item => collapsed.has(item.id));
  const toggleLabel = allCollapsed ? "展开全部目录" : "折叠全部目录";

  function stateOf(item: DocumentSummary) {
    if (!item.publishedAt) return "draft";
    return item.publishedVersion !== item.version || (item.id === activeId && activeDirty) ? "changed" : "published";
  }

  const counts = { all: 0, draft: 0, changed: 0, published: 0 };
  const matches = documents.filter(item => {
    if (searchTerm && !item.title.toLowerCase().includes(searchTerm) && !item.slug.toLowerCase().includes(searchTerm)) return false;
    const state = stateOf(item);
    counts[state]++;
    return filter === "all" || filter === state;
  });

  counts.all = counts.draft + counts.changed + counts.published;
  const index = Math.min(cursor, matches.length - 1);
  const selected = focused && filtered ? matches[index] : undefined;

  useEffect(() => {
    if (filtered || !activeId) return;
    reveal(ownerId ?? null);
    const frame = requestAnimationFrame(() => {
      searchRef.current?.closest("aside")?.querySelector('.tree-document[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeId, ownerId, filtered, searchRef, reveal]);

  useEffect(() => {
    const tree = searchRef.current?.closest("aside")?.querySelector(".admin-tree");
    if (!tree) return;
    if (selected) tree.querySelector(".is-highlighted")?.scrollIntoView({ block: "nearest" });
    else if (filtered) tree.scrollTop = 0;
  }, [selected, filtered, searchRef, searchTerm, filter]);

  useEffect(() => {
    function search(event: KeyboardEvent) {
      if (event.key !== "/" || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest("input, textarea, select, [role=menu], [role=listbox]"))) return;
      const input = searchRef.current;
      if (!input?.getClientRects().length || document.querySelector("dialog[open]:not(.admin-nav-dialog)")) return;
      event.preventDefault();
      input.select();
    }
    window.addEventListener("keydown", search);
    return () => window.removeEventListener("keydown", search);
  }, [searchRef]);

  function reset() {
    setCursor(0);
    setQuery("");
    setFilter("all");
  }

  function row(item: DocumentSummary, depth = 0): React.ReactNode {
    const hasChildren = !filtered && treeIndex.has(item.id);
    const isCollapsed = collapsed.has(item.id);
    const active = activeId === item.id;
    const pending = openingId === item.id;
    const highlighted = selected?.id === item.id;
    const state = stateOf(item);
    const path = `/admin/${item.id}`;
    return <div key={item.id}>
      <div className={`admin-tree-row ${active ? "is-active" : ""} ${highlighted ? "is-highlighted" : ""}`} style={{ paddingInlineStart: filtered ? 10 : 4 + Math.min(depth, 5) * 14 }}>
        {hasChildren ? <button className="tree-toggle" aria-label={isCollapsed ? `展开 ${item.title}` : `折叠 ${item.title}`} aria-expanded={!isCollapsed} onClick={() => toggleBranch(item.id)}>
          {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        </button> : !filtered && <span className="tree-toggle-space" />}
        <button className="tree-document" aria-label={item.title || "未命名文档"} aria-busy={pending}
          title={`${item.title} · /docs/${item.slug}`} onMouseEnter={() => prefetch(path)} onFocus={() => prefetch(path)}
          onClick={() => navigate(path)} disabled={action || pending} aria-current={active ? "page" : undefined}>
          {pending ? <LoaderCircle className="admin-spin" size={17} /> : <DocumentIcon icon={item.icon} />}
          <span className="tree-label">{item.title || "未命名文档"}{filtered && <small>/docs/{item.slug}</small>}</span>
          {state !== "published" && <span className="tree-draft-dot" data-state={state} title={state === "draft" ? "草稿" : "待发布更新"} />}
        </button>
        <button className="tree-add" aria-label={`在 ${item.title} 下新建文档`} onClick={() => { reset(); void createDocument(item.id); }} disabled={action || loading}><Plus size={14} /></button>
      </div>
      {!isCollapsed && hasChildren && treeIndex.get(item.id)?.map(child => row(child, depth + 1))}
    </div>;
  }

  const contents = (inputRef: React.Ref<HTMLInputElement>) => <>
    <div className="admin-sidebar-heading">
      <button className="admin-brand" onClick={() => navigate("/")} title={site.title}>
        <span className="brand-mark" aria-hidden="true"><DocumentIcon icon={site.icon} size={23} weight="bold" /></span>
        <strong>{site.title}</strong>
      </button>
      <Button variant="ghost" size="icon-sm" className="admin-create ml-auto" aria-label="新建文档" title="新建文档"
        disabled={action || loading} onClick={() => { reset(); void createDocument(); }}>
        <Plus size={17} weight="bold" />
      </Button>
      <button className="admin-icon-button mobile-only" aria-label="收起导航" onClick={onClose}><PanelLeftClose size={19} /></button>
    </div>
    <div className="admin-search">
      <Search size={16} />
      <Input className="h-8 p-0 shadow-none focus-visible:ring-0" ref={inputRef} suppressHydrationWarning value={query} name="workspace-search" autoComplete="off" spellCheck={false}
        onChange={event => { setQuery(event.target.value); setCursor(0); }}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder="搜索标题或路径" aria-label="查找工作台文档"
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape" && (query || filtered)) { event.preventDefault(); reset(); }
          if (!filtered || !matches.length) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setCursor((index + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
          }
          if (event.key === "Enter" && !action) {
            event.preventDefault();
            navigate(`/admin/${matches[index].id}`);
          }
        }}
      />
      {query ? <button className="admin-icon-button" aria-label="清空搜索" onClick={() => { setQuery(""); setCursor(0); searchRef.current?.focus(); }}><X size={14} /></button> : <kbd>/</kbd>}
    </div>
    <div className="admin-filters" role="group" aria-label="按发布状态筛选">
      {filters.map(([value, label, short]) => (
        <button key={value} aria-label={`${label} ${counts[value]}`} aria-pressed={filter === value} title={label}
          onClick={() => { setCursor(0); setFilter(value); }}>
          {short}<span className="tabular-nums">{counts[value]}</span>
        </button>
      ))}
    </div>
    <div className="admin-tree-label">
      <span aria-live="polite">{filtered ? `筛选结果 · ${matches.length}` : "文档目录"}</span>
      {filtered ? <button onClick={reset}>清除筛选</button> : !!branches.length &&
        <button className="admin-icon-button" aria-label={toggleLabel} title={toggleLabel} onClick={() => toggleAll(!allCollapsed)}>
          {allCollapsed ? <CaretDoubleDown size={15} /> : <CaretDoubleUp size={15} />}
        </button>}
    </div>
    <nav className="admin-tree" aria-label="文档目录">
      {(filtered ? matches : treeIndex.get(null))?.map(item => row(item))}
      {filtered && activeId && !matches.some(item => item.id === activeId) &&
        <button className="tree-locate" onClick={reset}>定位当前文档</button>}
      {!loading && !matches.length && <p className="tree-empty">{filtered ? "没有符合条件的文档" : "暂无文档"}</p>}
    </nav>
    <div className="admin-sidebar-bottom">
      <button onClick={onTransfer} disabled={action || loading}><FileText size={17} /> 导入与导出</button>
      <button onClick={onSettings} disabled={action}><Settings2 size={17} /> 站点设置</button>
      <button onClick={() => navigate("/")} disabled={action}><ArrowUpRight size={17} /> 访问文档站</button>
      <button onClick={onLogout} disabled={action}><LogOut size={16} /> 退出登录</button>
    </div>
  </>;
  return <>
    <aside className="admin-sidebar admin-desktop-sidebar">{contents(desktopSearchRef)}</aside>
    <SurfaceDialog open={sidebarOpen} onClose={onClose} label="工作台文档导航" className="admin-nav-dialog">
      <aside className="admin-sidebar">{contents(mobileSearchRef)}</aside>
    </SurfaceDialog>
  </>;
}
