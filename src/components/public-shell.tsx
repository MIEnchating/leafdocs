"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { PanelLeftClose, Search } from "@/components/icons";
import { CopyPageLink } from "./copy-page-link";
import { Brand } from "./brand";
import { AppearancePicker } from "./appearance-picker";
import { ReaderLoading } from "./reader-loading";
import { PublicDirectory, type NavigationDocument } from "./public-directory";
import { PublicSearchDialog } from "./public-search-dialog";
import { MotionRegion } from "./ui/motion-region";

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
  const mainPath = useRef(pathname);
  const mainRef = useRef<HTMLElement>(null);
  const searchDestination = useRef<string | null>(null);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const changed = mainPath.current !== pathname;
    mainPath.current = pathname;
    if (changed) {
      // Clear the old page's overlays before the new page accepts shortcuts.
      setPendingPath(null);
      setMobileOpen(false);
      setSearchOpen(false);
    }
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
  function navigateHome(section: "overview" | "recent") {
    setMobileOpen(false);
    // Repeated visits to the same URL don't trigger the pathname effect.
    if (pathname !== "/") return;
    if (section === "recent") document.getElementById("recent-updates")?.scrollIntoView({ behavior: "instant" });
    else mainRef.current?.scrollTo({ top: 0, behavior: "instant" });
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
  const searchButton = (
    <button
      type="button" className="search-trigger" title={`搜索文档 (${searchShortcut})`}
      aria-label="搜索文档…" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={openSearch}
    >
      <Search size={17} weight="regular" /><span>搜索文档…</span><kbd>{searchShortcut}</kbd>
    </button>
  );
  const busy = pendingPath !== null && pendingPath !== pathname;

  return (
    <div className="public-app" data-sidebar-hidden={sidebarHidden}>
      <a className="skip-link" href="#main-content">跳转到正文</a>
      <header className="site-header">
        <div className="header-brand">
          <Brand onNavigate={() => navigateHome("overview")} />
          {searchButton}
        </div>
        <div className="header-document">
          <button
            type="button" className="icon-button desktop-directory-toggle"
            aria-label={sidebarHidden ? "展开文档目录" : "收起文档目录"}
            title={sidebarHidden ? "展开文档目录" : "收起文档目录"}
            aria-expanded={!sidebarHidden} aria-controls="public-directory"
            onClick={() => setSidebarHidden(value => !value)}
          >
            <PanelLeftClose size={18} weight="regular" />
          </button>
          <nav aria-label="面包屑">
            {activeDocument ? <>
              {parent ? <Link href={`/docs/${parent.slug}`}>{parent.title}</Link> : <Link href="/">首页</Link>}
              <span aria-hidden="true">/</span>
              <span aria-current="page" title={activeDocument.title}>{activeDocument.title}</span>
            </> : pathname === "/" ? <span aria-current="page">首页</span> : <Link href="/">首页</Link>}
          </nav>
        </div>
        <div className="header-actions">
          <AppearancePicker />
          {activeDocument && <CopyPageLink key={activeDocument.id} />}
          <Link href="/admin" className="header-manage">工作台</Link>
          <button
            type="button" className="icon-button mobile-menu" aria-label="打开文档目录"
            aria-expanded={mobileOpen} aria-haspopup="dialog" onClick={() => setMobileOpen(true)}
          >
            <span className="menu-glyph" aria-hidden="true"><i /><i /></span>
          </button>
        </div>
      </header>
      <PublicDirectory
        documents={documents} pathname={pathname} activeDocument={activeDocument}
        sidebarHidden={sidebarHidden} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)}
        onNavigate={prepareDocumentNavigation} onHome={navigateHome} searchButton={searchButton}
      />
      <main ref={mainRef} className="public-main" id="main-content" tabIndex={-1} aria-busy={busy}>
        <MotionRegion motionKey={pathname}>{busy ? <ReaderLoading /> : children}</MotionRegion>
      </main>
      <PublicSearchDialog open={searchOpen} instant={keyboardSearch} onClose={() => setSearchOpen(false)} onNavigate={openSearchResult} />
    </div>
  );
}
