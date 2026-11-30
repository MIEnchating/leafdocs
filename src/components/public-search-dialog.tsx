"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronRight, FileText, Search, X } from "./icons";
import { ScrollArea } from "./scroll-area";
import { SurfaceDialog } from "./surface-dialog";

type SearchResult = { id: string; title: string; slug: string; excerpt: string };
type SearchResponse =
  | { query: string; results: SearchResult[] }
  | { query: string; error: true };

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return text;
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = Array.from(text.matchAll(new RegExp(literal, "giu")));
  if (!matches.length) return text;
  let start = 0;
  return <>{matches.map(({ 0: match, index }) => {
    const before = text.slice(start, index);
    start = index + match.length;
    return <span key={index}>{before}<mark>{match}</mark></span>;
  })}{text.slice(start)}</>;
}

export function PublicSearchDialog({ open, onClose, instant, onNavigate }: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  onNavigate: (slug: string) => void;
}) {
  const [input, setInput] = useState("");
  const [composing, setComposing] = useState(false);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [attempt, setAttempt] = useState(0);
  const searchInput = useRef<HTMLInputElement>(null);
  const resultList = useRef<HTMLDivElement>(null);
  const query = composing ? "" : input.trim().slice(0, 120);
  const current = response?.query === query ? response : null;
  const results = current && "results" in current ? current.results : [];
  const searching = Boolean(query && !current);
  const failed = Boolean(current && "error" in current);

  useEffect(() => {
    if (open) searchInput.current?.focus();
    else setComposing(false);
  }, [open]);

  useEffect(() => {
    if (!open || !query) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const reply = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!reply.ok) throw new Error("搜索失败");
        const results: SearchResult[] = await reply.json();
        if (!controller.signal.aborted) setResponse({ query, results });
      } catch {
        if (!controller.signal.aborted) setResponse({ query, error: true });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, attempt]);

  function changeInput(value: string) {
    if (value.trim().slice(0, 120) !== input.trim().slice(0, 120)) setResponse(null);
    setInput(value);
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.nativeEvent.isComposing || composing || event.altKey || event.ctrlKey || event.metaKey) return;
    const links = Array.from(resultList.current?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []);
    if (!links.length) return;
    const fromInput = event.target === searchInput.current;
    const index = links.findIndex(link => link === event.target);
    if (!fromInput && index === -1) return;

    if (fromInput && event.key === "Enter") {
      event.preventDefault();
      links[0].click();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = event.key === "ArrowDown" ? index + 1 : fromInput ? links.length - 1 : index - 1;
      if (links[next]) links[next].focus();
      else searchInput.current?.focus();
    }
  }

  const message = searching ? "正在搜索…" : failed ? "搜索暂时不可用" : query ? "未找到相关文档" : "输入标题或正文关键词";

  return (
    <SurfaceDialog open={open} onClose={onClose} label="搜索文档" className="search-dialog" instant={instant}>
      <div className="search-dialog-body" onKeyDown={handleKeys}>
        <div className="search-dialog-input">
          <Search size={20} />
          <input
            ref={searchInput} suppressHydrationWarning aria-label="搜索文档"
            name="q" autoComplete="off" enterKeyHint="search" spellCheck={false}
            placeholder="搜索标题或正文…" value={input} onChange={event => changeInput(event.target.value)}
            onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
          />
          {input && <button className="search-clear" aria-label="清空关键词" onClick={() => {
            changeInput("");
            searchInput.current?.focus();
          }}>清空</button>}
          <button className="icon-button" aria-label="关闭搜索" onClick={onClose}><X size={18} /></button>
        </div>
        <p className="sr-only" role="status">{results.length ? `找到 ${results.length} 篇文档` : message}</p>
        <ScrollArea ref={resultList} className="search-results" orientation="vertical" aria-busy={searching}>
          {results.length ? results.map(result => (
            <Link key={result.id} href={`/docs/${result.slug}`} onNavigate={() => {
              onNavigate(result.slug);
              changeInput("");
              onClose();
            }}>
              <FileText size={18} />
              <div>
                <strong><Highlight text={result.title} query={query} /></strong>
                {result.excerpt && <p><Highlight text={result.excerpt} query={query} /></p>}
              </div>
              <ChevronRight className="search-result-arrow" size={16} />
            </Link>
          )) : (
            <div className="search-message">
              <p>{message}</p>
              {failed && <button className="button" onClick={() => {
                searchInput.current?.focus();
                setResponse(null);
                setAttempt(value => value + 1);
              }}>重试</button>}
            </div>
          )}
        </ScrollArea>
        <div className="search-dialog-footer" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
          <span><kbd>Enter</kbd> 打开</span>
          <span><kbd>Esc</kbd> 关闭</span>
        </div>
      </div>
    </SurfaceDialog>
  );
}
