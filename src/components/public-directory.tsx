"use client";

import Link, { useLinkStatus } from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { indexDocumentTree } from "@/lib/document-tree";
import type { PublishedDocument } from "@/lib/types";
import { BookOpen, ChevronDown, ChevronRight, LoaderCircle } from "./icons";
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
  onNavigate: (slug: string) => void;
  searchButton: ReactNode;
};

function NavigationIcon({ icon }: { icon: string }) {
  const { pending } = useLinkStatus();
  return <span className="nav-doc-icon" data-navigation-pending={pending} role={pending ? "status" : undefined} aria-label={pending ? "正在打开文档" : undefined}>{pending ? <LoaderCircle size={17} className="navigation-spinner" /> : <DocumentIcon icon={icon} />}</span>;
}

function DocumentNavigationLink({ doc, pathname, depth, onNavigate }: {
  doc: NavigationDocument;
  pathname: string;
  depth: number;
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
      style={{ paddingInlineStart: 8 + Math.min(depth, 5) * 10 }}
      aria-current={pathname === href ? "page" : undefined}
    >
      <NavigationIcon icon={doc.icon} /><span>{doc.title}</span>
    </Link>
  );
}

export function PublicDirectory({ documents, pathname, activeDocument, sidebarHidden, mobileOpen, onCloseMobile, onNavigate, searchButton }: Props) {
  const treeIndex = useMemo(() => indexDocumentTree(documents), [documents]);
  const [collapsedBranches, setCollapsedBranches] = useState<Set<string>>(new Set());
  const sidebarRef = useRef<HTMLElement>(null);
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
    const sidebar = sidebarRef.current;
    if (!sidebar?.clientHeight) return;
    const selected = sidebar.querySelector('[aria-current="page"]');
    if (!selected) return;
    const bounds = sidebar.getBoundingClientRect();
    const row = selected.getBoundingClientRect();
    if (row.top < bounds.top + 8) sidebar.scrollBy({ top: row.top - bounds.top - 8, behavior: "instant" });
    if (row.bottom > bounds.bottom - 8) sidebar.scrollBy({ top: row.bottom - bounds.bottom + 8, behavior: "instant" });
  }, [pathname, sidebarHidden, collapsedBranches]);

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
          <DocumentNavigationLink doc={doc} pathname={pathname} depth={depth} onNavigate={slug => { onNavigate(slug); onCloseMobile(); }} />
          {hasChildren && <button type="button" className="directory-toggle" aria-label={`${expanded ? "折叠" : "展开"} ${doc.title}的子文档`} aria-expanded={expanded} onClick={() => toggleBranch(doc.id)}>
            {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>}
        </div>
        {hasChildren && expanded && tree(doc.id, depth + 1)}
      </div>;
    });
  }

  const directory = <>
    <Link href="/" onNavigate={onCloseMobile} className={`sidebar-link overview-link ${pathname === "/" ? "active" : ""}`} aria-current={pathname === "/" ? "page" : undefined}><BookOpen size={18} weight="regular" /><span>文档概览</span></Link>
    <div className="sidebar-section-label">文档目录</div>
    <nav className="document-nav" aria-label="文档目录">{tree()}</nav>
  </>;

  return <>
    <aside ref={sidebarRef} className="public-sidebar" id="public-directory" aria-label="文档导航" inert={sidebarHidden}>{directory}</aside>
    <SurfaceDialog open={mobileOpen} onClose={onCloseMobile} label="浏览文档目录" className="mobile-nav-dialog">
      <div className="mobile-nav-heading">
        <Brand />
        <button className="icon-button" aria-label="关闭文档目录" onClick={onCloseMobile}><span className="menu-glyph is-open" aria-hidden="true"><i /><i /></span></button>
      </div>
      <div className="mobile-nav-content">{searchButton}{directory}</div>
      <Link className="mobile-nav-workspace" href="/admin" onClick={onCloseMobile}>进入文档工作台</Link>
    </SurfaceDialog>
  </>;
}
