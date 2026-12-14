"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DocumentHeading } from "@/lib/document-outline";
import { ListBullets } from "@phosphor-icons/react/dist/ssr";
import { ChevronDown } from "./icons";

export function ReaderLayout({ items, header, children }: {
  items: DocumentHeading[];
  header: ReactNode;
  children: ReactNode;
}) {
  const [activeId, setActiveId] = useState<string>();
  const articleRef = useRef<HTMLElement>(null);
  const outline = useRef<HTMLElement>(null);

  useEffect(() => {
    const panel = outline.current;
    if (!panel?.clientHeight || panel.scrollHeight <= panel.clientHeight) return;
    const link = panel.querySelector('[aria-current="location"]');
    if (!link) return;
    const bounds = panel.getBoundingClientRect();
    const active = link.getBoundingClientRect();
    if (active.top < bounds.top) panel.scrollBy({ top: active.top - bounds.top, behavior: "instant" });
    if (active.bottom > bounds.bottom) panel.scrollBy({ top: active.bottom - bounds.bottom, behavior: "instant" });
  }, [activeId]);

  useEffect(() => {
    const article = articleRef.current;
    const scroller = article?.closest("main");
    if (!article || !scroller || !items.length) return;
    let headings: HTMLElement[] = [];
    let frame = 0;
    let positions: number[] = [];
    let offset = 20;
    let needsMeasure = true;
    const update = () => {
      frame = 0;
      if (needsMeasure) {
        const byId = new Map(Array.from(article.querySelectorAll<HTMLElement>(":is(h2, h3, h4, h5, h6)[id]"), heading => [heading.id, heading]));
        headings = items.map(item => byId.get(item.id)).filter((element): element is HTMLElement => element !== undefined);
        if (!headings.length) return;
        offset = (parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0) + 20;
        positions = headings.map(heading => heading.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop);
        needsMeasure = false;
      }
      // Read heading geometry only after layout changes, not on every scroll frame.
      let low = 0;
      let high = positions.length;
      while (low < high) {
        const middle = (low + high) >>> 1;
        if (positions[middle] <= scroller.scrollTop + offset) low = middle + 1;
        else high = middle;
      }
      let current = headings[Math.max(0, low - 1)];
      if (scroller.scrollHeight <= scroller.clientHeight + 2) {
        const hash = window.location.hash;
        current = headings.find(heading => `#${encodeURIComponent(heading.id)}` === hash) ?? current;
      }
      // The last section may be too short to reach the sticky header.
      if (scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) current = headings.at(-1)!;
      setActiveId(current?.id);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const measure = () => { needsMeasure = true; schedule(); };
    const observer = new ResizeObserver(measure);
    observer.observe(article);
    observer.observe(scroller);
    scroller.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("hashchange", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scroller.removeEventListener("scroll", schedule);
      window.removeEventListener("hashchange", schedule);
    };
  }, [items]);

  const hasOutline = items.length > 0;
  const links = hasOutline && <ul className="outline-links">
    {items.map(item => <li key={item.id}>
      <a
        href={`#${encodeURIComponent(item.id)}`}
        style={{ paddingInlineStart: 10 + Math.min(item.depth, 4) * 10 }}
        aria-current={activeId === item.id ? "location" : undefined}
        onClick={event => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          const disclosure = event.currentTarget.closest<HTMLDetailsElement>(".mobile-outline");
          if (!disclosure) return;
          disclosure.open = false;
          document.getElementById(item.id)?.focus({ preventScroll: true });
        }}
      >
        {item.title}
      </a>
    </li>)}
  </ul>;

  return <div className="reader-layout" data-has-outline={hasOutline || undefined}>
    <article ref={articleRef} className="reader-article">
      {header}
      {hasOutline && <details className="mobile-outline">
        <summary><span>本页内容</span><ChevronDown size={16} /></summary>
        {links}
      </details>}
      {children}
    </article>
    {hasOutline && <nav ref={outline} className="reader-outline" aria-label="本页内容">
      <div className="mb-3 flex items-center gap-2 font-semibold"><ListBullets size={16} />本页内容</div>
      {links}
    </nav>}
  </div>;
}
