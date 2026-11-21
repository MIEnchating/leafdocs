"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { BookOpen, ChevronRight, FileText, LoaderCircle, Search, X } from "@/components/icons";
import { DocumentIcon } from "./document-icon";
import { Brand } from "./brand";
import { SurfaceDialog } from "./surface-dialog";
import { ScrollArea } from "./scroll-area";
import { useTheme } from "./theme-provider";
import { AppearancePicker } from "./appearance-picker";
import { ReaderLoading } from "./reader-loading";
import { indexDocumentTree } from "@/lib/document-tree";
import { MotionRegion } from "./ui/motion-region";
import type { PublishedDocument } from "@/lib/types";

type NavDoc = Pick<PublishedDocument, "id" | "title" | "slug" | "icon" | "parentId" | "position">;
type SearchResult = { id: string; title: string; slug: string; excerpt: string };

function NavigationIcon({ icon }: { icon: string }) {
  const { pending } = useLinkStatus();
  return <span className="nav-doc-icon" data-navigation-pending={pending} role={pending ? "status" : undefined} aria-label={pending ? "正在打开文档" : undefined}>{pending ? <LoaderCircle size={17} className="navigation-spinner" /> : <DocumentIcon icon={icon} />}</span>;
}

function DocumentNavigationLink({ doc, pathname, depth, onNavigate }: {
  doc: NavDoc;
  pathname: string;
  depth: number;
  onNavigate: (event: MouseEvent<HTMLAnchorElement>, slug: string) => void;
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
      onClick={event => onNavigate(event, doc.slug)}
      className={`sidebar-link ${pathname === href ? "active" : ""}`}
      style={{ paddingInlineStart: 12 + Math.min(depth, 5) * 12 }}
      aria-current={pathname === href ? "page" : undefined}
    >
      <NavigationIcon icon={doc.icon} /><span>{doc.title}</span>
    </Link>
  );
}

export function PublicShell({ documents, children }: { documents: NavDoc[]; children: React.ReactNode }) {
  const treeIndex = useMemo(() => indexDocumentTree(documents), [documents]);
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { preferencesReady } = useTheme();
  const searchInput = useRef<HTMLInputElement>(null);
  const [keyboardSearch, setKeyboardSearch] = useState(false);
  const previousPath = useRef(pathname);
  const mainRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const hash = window.location.hash.slice(1);
    let target: HTMLElement | null = null;
    try { target = hash ? document.getElementById(decodeURIComponent(hash)) : null; } catch { /* Ignore malformed fragment identifiers. */ }
    if (target && main.contains(target)) target.scrollIntoView({ behavior: "instant", block: "start" });
    else main.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    setPendingPath(null);
    setMobileOpen(false); setSearchOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!pendingPath) return;
    const timer = setTimeout(() => setPendingPath(current => current === pendingPath ? null : current), 15_000);
    return () => clearTimeout(timer);
  }, [pendingPath]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !document.querySelector("dialog[open]:not(.search-dialog):not(.mobile-nav-dialog)")) { event.preventDefault(); setKeyboardSearch(true); setMobileOpen(false); setSearchOpen(value => !value); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const closeMobile = () => { if (query.matches) setMobileOpen(false); };
    query.addEventListener("change", closeMobile);
    return () => query.removeEventListener("change", closeMobile);
  }, []);

  function openSearch() {
    setKeyboardSearch(false);
    setMobileOpen(false);
    setSearchOpen(true);
  }
  function prepareDocumentNavigation(event: MouseEvent<HTMLAnchorElement>, slug: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = `/docs/${slug}`;
    if (pathname !== target) setPendingPath(target);
  }
  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const controller = new AbortController();
    if (!query.trim()) { setResults([]); setLoading(false); setError(""); return () => controller.abort(); }
    setLoading(true); setResults([]); setError("");
    const timer = setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error("搜索暂时不可用，请稍后重试。");
        const data = await response.json();
        if (!controller.signal.aborted) setResults(data);
      } catch (caught) {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "搜索失败");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, searchOpen]);

  function tree(parentId: string | null, depth = 0): React.ReactNode {
    return (treeIndex.get(parentId) ?? []).map((doc, index) => <div key={doc.id} style={{ "--nav-index": Math.min(index, 5) } as CSSProperties}>
      <DocumentNavigationLink doc={doc} pathname={pathname} depth={depth} onNavigate={event => { prepareDocumentNavigation(event, doc.slug); setMobileOpen(false); }} />
      {depth < 64 && tree(doc.id, depth + 1)}
    </div>);
  }

  const directory = <>
    <button className="search-trigger" disabled={!preferencesReady} onClick={openSearch}><Search size={17} /><span>搜索文档…</span><kbd>⌘ K</kbd></button>
    <Link href="/" onClick={() => setMobileOpen(false)} className={`sidebar-link overview-link ${pathname === "/" ? "active" : ""}`} aria-current={pathname === "/" ? "page" : undefined}><BookOpen size={18} weight="regular" /><span>文档概览</span></Link>
    <div className="sidebar-section-label">文档目录</div><nav className="document-nav" aria-label="文档目录">{tree(null)}</nav>
  </>;

  return <div className="public-app"><a className="skip-link" href="#main-content">跳转到正文</a>
    <header className="site-header"><div className="header-brand">
      <button className="icon-button mobile-menu" disabled={!preferencesReady} aria-label="打开文档目录" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><span className={`menu-glyph ${mobileOpen ? "is-open" : ""}`} aria-hidden="true"><i /><i /></span></button><Brand />
    </div>
      <div className="header-actions">
        <button className="icon-button mobile-search" disabled={!preferencesReady} aria-label="搜索文档" onClick={openSearch}><Search size={19} /></button>
        <AppearancePicker showLabel />
        <Link href="/admin" className="header-manage">工作台</Link>
      </div>
    </header>
    <aside className="public-sidebar">{directory}</aside>
    <main ref={mainRef} className="public-main" id="main-content" tabIndex={-1} aria-busy={pendingPath !== null && pendingPath !== pathname}><MotionRegion motionKey={pathname}>{pendingPath !== null && pendingPath !== pathname ? <ReaderLoading /> : children}</MotionRegion></main>

    <SurfaceDialog open={mobileOpen} onClose={() => setMobileOpen(false)} label="浏览文档目录" className="mobile-nav-dialog">
      <div className="mobile-nav-heading"><Brand /><button className="icon-button" aria-label="关闭文档目录" onClick={() => setMobileOpen(false)}><span className="menu-glyph is-open" aria-hidden="true"><i /><i /></span></button></div>
      <div className="mobile-nav-content">{directory}</div>
      <Link className="mobile-nav-workspace" href="/admin" onClick={() => setMobileOpen(false)}>进入文档工作台</Link>
    </SurfaceDialog>

    <SurfaceDialog open={searchOpen} onClose={() => setSearchOpen(false)} label="搜索文档" className="search-dialog" instant={keyboardSearch}>
      <div className="search-dialog-input"><Search size={20} /><input ref={searchInput} suppressHydrationWarning aria-label="搜索文档" placeholder="搜索标题或文档内容…" value={query} onChange={event => setQuery(event.target.value)} /><button className="icon-button" aria-label="关闭搜索" onClick={() => setSearchOpen(false)}><X size={18} /></button></div>
      <ScrollArea className="search-results" orientation="vertical" aria-live="polite">{loading ? <p className="search-message">正在搜索…</p> : error ? <p role="alert" className="search-message">{error}</p> : results.length ? results.map(result => <Link key={result.id} href={`/docs/${result.slug}`} onClick={event => { prepareDocumentNavigation(event, result.slug); setSearchOpen(false); }}><FileText size={18} /><div><strong>{result.title}</strong><p>{result.excerpt}</p></div><ChevronRight size={16} /></Link>) : <p className="search-message">{query ? "没有找到相关文档，换个关键词试试。" : "输入关键词，开始探索文档。"}</p>}</ScrollArea>
      <div className="search-dialog-footer">搜索已发布的文档 <kbd>ESC 关闭</kbd></div>
    </SurfaceDialog>
  </div>;
}
