"use client";

import Link, { useLinkStatus, type LinkProps } from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { indexDocumentTree } from "@/lib/document-tree";
import type { PublishedDocument } from "@/lib/types";
import { BookOpen, ChevronDown, ChevronRight, Clock3, LoaderCircle } from "./icons";
import { Brand } from "./brand";
import { DocumentIcon } from "./document-icon";
import { SurfaceDialog } from "./surface-dialog";

export type NavigationDocument = Pick<PublishedDocument, "id" | "title" | "slug" | "icon" | "parentId" | "position">;
type Props = {
  documents: NavigationDocument[];
  pathname: string;
  activeDocument?: NavigationDocument;
  sidebarHidden: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  homeLinks: Record<"overview" | "recent", LinkProps>;
  onNavigate: (slug: string) => void;
  searchButton: ReactNode;
};

function NavigationIcon({ icon }: { icon: string }) {
  const { pending } = useLinkStatus();
  return <span className="nav-doc-icon" data-navigation-pending={pending} role={pending ? "status" : undefined} aria-label={pending ? "正在打开文档" : undefined}>{pending ? <LoaderCircle size={17} className="navigation-spinner" /> : <DocumentIcon icon={icon} />}</span>;
}

function DocumentNavigationLink({ doc, pathname, onNavigate }: {
  doc: NavigationDocument;
  pathname: string;
  onNavigate: (slug: string) => void;
}) {
  const [prefetch, setPrefetch] = useState(false);
  const href = `/docs/${doc.slug}`;
  const enablePrefetch = () => setPrefetch(true);
  return (
    <Link
      href={href}
      prefetch={prefetch}
      onMouseEnter={enablePrefetch}
      onFocus={enablePrefetch}
      onNavigate={() => onNavigate(doc.slug)}
      className={`sidebar-link ${pathname === href ? "active" : ""}`}
      title={doc.title}
      aria-current={pathname === href ? "page" : undefined}
    >
      <NavigationIcon icon={doc.icon} /><span>{doc.title}</span>
    </Link>
  );
}

export function PublicDirectory({ documents, pathname, activeDocument, sidebarHidden, mobileOpen, onCloseMobile, homeLinks, onNavigate, searchButton }: Props) {
  const recent = useSearchParams().get("sort") === "recent" && pathname === "/";
  const treeIndex = useMemo(() => indexDocumentTree(documents), [documents]);
  const [collapsedBranches, setCollapsedBranches] = useState<Set<string>>(new Set());
  const sidebarRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const activeAncestors = useMemo(() => {
    const parentById = new Map(documents.map(document => [document.id, document.parentId]));
    const ancestors = new Set<string>();
    let parent = activeDocument?.parentId;
    while (parent && !ancestors.has(parent)) {
      ancestors.add(parent);
      parent = parentById.get(parent);
    }
    return ancestors;
  }, [activeDocument, documents]);

  useEffect(() => {
    if (!activeAncestors.size) return;
    setCollapsedBranches(current => {
      const next = new Set([...current].filter(id => !activeAncestors.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [activeAncestors]);

  useEffect(() => {
    const sidebar = mobileOpen ? drawerRef.current : sidebarRef.current;
    if (!sidebar) return;
    const selected = sidebar.querySelector('.document-nav [aria-current="page"]');
    if (!selected) return;
    const observer = new ResizeObserver(() => {
      if (!sidebar.clientHeight) return;
      const bounds = sidebar.getBoundingClientRect();
      const row = selected.getBoundingClientRect();
      if (row.top < bounds.top + 8) sidebar.scrollBy({ top: row.top - bounds.top - 8, behavior: "instant" });
      else if (row.bottom > bounds.bottom - 8) sidebar.scrollBy({ top: row.bottom - bounds.bottom + 8, behavior: "instant" });
    });
    observer.observe(sidebar);
    return () => observer.disconnect();
  }, [pathname, mobileOpen, sidebarHidden, collapsedBranches]);

  function toggleBranch(id: string) {
    setCollapsedBranches(current => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function tree(parentId: string | null = null, depth = 0): React.ReactNode {
    return (treeIndex.get(parentId) ?? []).map(doc => {
      const hasChildren = depth < 64 && treeIndex.has(doc.id);
      const expanded = !collapsedBranches.has(doc.id);
      return <div key={doc.id}>
        <div className="directory-row">
          <DocumentNavigationLink doc={doc} pathname={pathname} onNavigate={slug => { onNavigate(slug); onCloseMobile(); }} />
          {hasChildren && <button type="button" className="directory-toggle" aria-label={`${expanded ? "折叠" : "展开"} ${doc.title}的子文档`} aria-expanded={expanded} onClick={() => toggleBranch(doc.id)}>
            {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>}
        </div>
        {hasChildren && expanded && <div className={depth < 5 ? "directory-branch" : undefined}>{tree(doc.id, depth + 1)}</div>}
      </div>;
    });
  }

  const directory = documents.length > 0 && <>
    <div className="sidebar-section-label">文档目录</div>
    <nav className="document-nav" aria-label="文档目录">{tree()}</nav>
  </>;
  const shortcuts = <nav className="directory-shortcuts" aria-label="快捷导航">
    <Link {...homeLinks.overview} className={`sidebar-link overview-link ${pathname === "/" && !recent ? "active" : ""}`} aria-current={pathname === "/" && !recent ? "page" : undefined}>
      <BookOpen size={17} weight="regular" /><span>文档概览</span>
    </Link>
    {documents.length > 0 && <Link {...homeLinks.recent} className={`sidebar-link ${recent ? "active" : ""}`} aria-current={recent ? "page" : undefined}>
      <Clock3 size={17} weight="regular" /><span>最近更新</span>
    </Link>}
  </nav>;

  return <>
    <aside className="public-sidebar" id="public-directory" aria-label="文档导航" inert={sidebarHidden}>
      <div ref={sidebarRef} className="directory-scroll">{shortcuts}{directory}</div>
    </aside>
    <SurfaceDialog open={mobileOpen} onClose={onCloseMobile} label="浏览文档目录" className="mobile-nav-dialog">
      <div className="mobile-nav-heading">
        <Brand {...homeLinks.overview} />
        <button className="icon-button" aria-label="关闭文档目录" onClick={onCloseMobile}><span className="menu-glyph is-open" aria-hidden="true"><i /><i /></span></button>
      </div>
      {searchButton}
      <div className="mobile-nav-content" ref={drawerRef}>{directory}{shortcuts}</div>
      <Link className="mobile-nav-workspace" href="/admin" onClick={onCloseMobile}>进入文档工作台</Link>
    </SurfaceDialog>
  </>;
}
