import { useRef, useState } from "react";
import { SurfaceDialog } from "@/components/surface-dialog";
import { DocumentIcon } from "@/components/document-icon";
import { ArrowUpRight, ChevronDown, ChevronRight, FileText, LogOut, PanelLeftClose, Plus, Search, Settings2, X } from "@/components/icons";
import { useSiteSettings } from "@/components/site-provider";
import type { DocumentSummary } from "@/lib/types";
import type { indexDocumentTree } from "@/lib/document-tree";

type Props = {
  documents: DocumentSummary[];
  treeIndex: ReturnType<typeof indexDocumentTree<DocumentSummary>>;
  activeId?: string;
  action: boolean;
  loading: boolean;
  sidebarOpen: boolean;
  collapsed: Set<string>;
  toggleBranch: (id: string) => void;
  navigate: (path: string) => void;
  prefetch: (path: string) => void;
  createDocument: (parentId?: string) => Promise<void>;
  onClose: () => void;
  onTransfer: () => void;
  onSettings: () => void;
  onLogout: () => void;
};

export function WorkspaceDirectory({
  documents, treeIndex, activeId, action, loading, sidebarOpen, collapsed, toggleBranch,
  navigate, prefetch, createDocument, onClose, onTransfer, onSettings, onLogout,
}: Props) {
  const site = useSiteSettings();
  const [query, setQuery] = useState("");
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const searchTerm = query.trim().toLowerCase();
  const matches = searchTerm ? documents.filter(item => item.title.toLowerCase().includes(searchTerm)) : [];
  const searchRef = sidebarOpen ? mobileSearchRef : desktopSearchRef;
  function clearSearch() {
    setQuery("");
    searchRef.current?.focus();
  }
  const childrenOf = (parentId: string | null) => treeIndex.get(parentId) ?? [];
  function tree(parentId: string | null = null, depth = 0): React.ReactNode {
    return childrenOf(parentId).map(item => {
      const hasChildren = treeIndex.has(item.id);
      const isCollapsed = collapsed.has(item.id);
      return <div key={item.id}>
        <div className={`admin-tree-row ${activeId === item.id ? "is-active" : ""}`} style={{ paddingInlineStart: 6 + Math.min(depth, 5) * 12 }}>
          {hasChildren ? <button className="tree-toggle" aria-label={isCollapsed ? `展开 ${item.title}` : `折叠 ${item.title}`} aria-expanded={!isCollapsed} onClick={() => toggleBranch(item.id)}>{isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}</button> : <span className="tree-toggle-space" />}
          <button className="tree-document" onMouseEnter={() => prefetch(`/admin/${item.id}`)} onFocus={() => prefetch(`/admin/${item.id}`)} onClick={() => navigate(`/admin/${item.id}`)} disabled={action} aria-current={activeId === item.id ? "page" : undefined}><DocumentIcon icon={item.icon} /><span>{item.title || "未命名文档"}</span>{!item.publishedAt && <span className="tree-draft-dot" title="未发布" />}</button>
          <button className="tree-add" aria-label={`在 ${item.title} 下新建文档`} onClick={() => void createDocument(item.id)} disabled={action}><Plus size={13} /></button>
        </div>
        {!isCollapsed && hasChildren && tree(item.id, depth + 1)}
      </div>;
    });
  }

  const contents = (inputRef: React.Ref<HTMLInputElement>) => <>
        <div className="admin-sidebar-heading"><button className="admin-brand" onClick={() => navigate("/")} title={site.title}><span className="brand-mark" aria-hidden="true"><DocumentIcon icon={site.icon} size={23} weight="bold" /></span><strong>{site.title}</strong></button><button className="admin-icon-button mobile-only" aria-label="收起导航" onClick={onClose}><PanelLeftClose size={19} /></button></div>
        <div className="admin-search">
          <Search size={15} />
          <input
            ref={inputRef} suppressHydrationWarning value={query}
            name="workspace-search" autoComplete="off" spellCheck={false}
            onChange={event => setQuery(event.target.value)} placeholder="查找文档…" aria-label="查找工作台文档"
          />
          {query && <button className="admin-icon-button" aria-label="清空搜索" onClick={clearSearch}><X size={13} /></button>}
        </div>
        <div className="admin-tree-label"><span>知识库</span><button className="admin-icon-button" aria-label="新建文档" title="新建文档" disabled={action} onClick={() => void createDocument()}><Plus size={16} /></button></div>
        <nav className="admin-tree" aria-label="文档目录">
          {searchTerm ? matches.map(item => <div className={`admin-tree-row ${activeId === item.id ? "is-active" : ""}`} key={item.id}><button className="tree-document" disabled={action} onClick={() => { setQuery(""); navigate(`/admin/${item.id}`); }}><DocumentIcon icon={item.icon} /><span>{item.title}</span></button></div>) : tree()}
          {searchTerm && !matches.length && <p className="tree-empty">没有找到相关文档</p>}
          {!loading && !documents.length && <p className="tree-empty">暂无文档</p>}
        </nav>
        <div className="admin-sidebar-bottom"><button onClick={onTransfer} disabled={action || loading}><FileText size={15} /> 导入与导出</button><button onClick={onSettings} disabled={action}><Settings2 size={15} /> 站点设置</button><button onClick={() => navigate("/")} disabled={action}><ArrowUpRight size={15} /> 访问文档站</button><button onClick={onLogout} disabled={action}><LogOut size={14} /> 退出登录</button></div>
      </>;
  return <>
    <aside className="admin-sidebar admin-desktop-sidebar">{contents(desktopSearchRef)}</aside>
    <SurfaceDialog open={sidebarOpen} onClose={onClose} label="工作台文档导航" className="admin-nav-dialog">
      <aside className="admin-sidebar">{contents(mobileSearchRef)}</aside>
    </SurfaceDialog>
  </>;
}
