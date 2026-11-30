"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type MouseEventHandler } from "react";
import { ArrowUpRight, ChevronRight, PanelLeftClose, Search } from "@/components/icons";
import { Brand } from "./brand";
import { AppearancePicker } from "./appearance-picker";
import { ReaderLoading } from "./reader-loading";
import { PublicDirectory, type NavigationDocument } from "./public-directory";
import { PublicSearchDialog } from "./public-search-dialog";
import { MotionRegion } from "./ui/motion-region";

type SearchTrigger = { shortcut: string; open: MouseEventHandler<HTMLButtonElement> };
const SearchTriggerContext = createContext<SearchTrigger | null>(null);

export function PublicSearchButton({ className = "" }: { className?: string }) {
  const search = useContext(SearchTriggerContext);
  return (
    <button
      type="button" className={`search-trigger ${className}`}
      aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={search?.open}
    >
      <Search size={17} /><span>搜索文档…</span><kbd>{search?.shortcut ?? "Ctrl K"}</kbd>
    </button>
  );
}

export function PublicShell({ documents, children }: { documents: NavigationDocument[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const activeDocument = documents.find(document => pathname === `/docs/${document.slug}`);
  const parent = activeDocument?.parentId ? documents.find(document => document.id === activeDocument.parentId) : undefined;
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [keyboardSearch, setKeyboardSearch] = useState(false);
  const [searchShortcut, setSearchShortcut] = useState("Ctrl K");
  const previousPath = useRef(pathname);
  const mainPath = useRef(pathname);
  const mainRef = useRef<HTMLElement>(null);
  const searchDestination = useRef<string | null>(null);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const changed = mainPath.current !== pathname;
    mainPath.current = pathname;
    const hash = window.location.hash.slice(1);
    let target: HTMLElement | null = null;
    try { target = hash ? document.getElementById(decodeURIComponent(hash)) : null; } catch { /* Ignore malformed fragment identifiers. */ }
    if (target && main.contains(target)) target.scrollIntoView({ behavior: "instant", block: "start" });
    else if (changed) main.scrollTo({ top: 0, behavior: "instant" });
    if (searchDestination.current === pathname) {
      searchDestination.current = null;
      main.focus({ preventScroll: true });
    }
  }, [pathname]);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    setPendingPath(null);
    setMobileOpen(false); setSearchOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!pendingPath) return;
    const timer = setTimeout(() => {
      if (searchDestination.current === pendingPath) searchDestination.current = null;
      setPendingPath(current => current === pendingPath ? null : current);
    }, 15_000);
    return () => clearTimeout(timer);
  }, [pendingPath]);
  useEffect(() => {
    if (/Mac|iPhone|iPad/i.test(navigator.platform)) setSearchShortcut("⌘ K");
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      if (document.querySelector("dialog[open]:not(.search-dialog):not(.mobile-nav-dialog)")) return;
      event.preventDefault();
      setKeyboardSearch(true);
      setMobileOpen(false);
      setSearchOpen(value => !value);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 861px)");
    const closeMobile = () => { if (query.matches) setMobileOpen(false); };
    query.addEventListener("change", closeMobile);
    return () => query.removeEventListener("change", closeMobile);
  }, []);

  function openSearch(event: MouseEvent<HTMLButtonElement>) {
    setKeyboardSearch(event.detail === 0);
    setMobileOpen(false);
    setSearchOpen(true);
  }
  function prepareDocumentNavigation(slug: string) {
    const target = `/docs/${slug}`;
    if (pathname !== target) setPendingPath(target);
  }
  function openSearchResult(slug: string) {
    const target = `/docs/${slug}`;
    if (target !== pathname) searchDestination.current = target;
    prepareDocumentNavigation(slug);
  }
  const searchButton = <PublicSearchButton />;

  return <SearchTriggerContext.Provider value={{ shortcut: searchShortcut, open: openSearch }}>
    <div className="public-app" data-home={pathname === "/" || undefined} data-sidebar-hidden={sidebarHidden}><a className="skip-link" href="#main-content">跳转到正文</a>
    <header className="site-header"><div className="header-brand">
      <button className="icon-button desktop-directory-toggle" aria-label={sidebarHidden ? "展开文档目录" : "收起文档目录"} aria-expanded={!sidebarHidden} aria-controls="public-directory" onClick={() => setSidebarHidden(value => !value)}><PanelLeftClose size={21} /></button>
      <button className="icon-button mobile-menu" aria-label="打开文档目录" aria-expanded={mobileOpen} aria-haspopup="dialog" onClick={() => setMobileOpen(true)}><span className={`menu-glyph ${mobileOpen ? "is-open" : ""}`} aria-hidden="true"><i /><i /></span></button>
      <Brand />
      {activeDocument && <div className="header-document" title={activeDocument.title}>
        <ChevronRight size={13} />
        {parent && <><Link href={`/docs/${parent.slug}`}>{parent.title}</Link><ChevronRight size={13} /></>}
        <span>{activeDocument.title}</span>
      </div>}
    </div>
      <div className="header-actions">
        <PublicSearchButton className="header-search" />
        <button className="icon-button mobile-search" aria-label="搜索文档" aria-haspopup="dialog" onClick={openSearch}><Search size={19} /></button>
        <AppearancePicker showLabel />
        <Link href="/admin" className="header-manage">工作台<ArrowUpRight size={13} /></Link>
      </div>
    </header>
    <PublicDirectory documents={documents} pathname={pathname} activeDocument={activeDocument} sidebarHidden={sidebarHidden} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} onNavigate={prepareDocumentNavigation} searchButton={searchButton} />
    <main ref={mainRef} className="public-main" id="main-content" tabIndex={-1} aria-busy={pendingPath !== null && pendingPath !== pathname}><MotionRegion motionKey={pathname}>{pendingPath !== null && pendingPath !== pathname ? <ReaderLoading /> : children}</MotionRegion></main>
    <PublicSearchDialog open={searchOpen} instant={keyboardSearch} onClose={() => setSearchOpen(false)} onNavigate={openSearchResult} />
    </div>
  </SearchTriggerContext.Provider>;
}
