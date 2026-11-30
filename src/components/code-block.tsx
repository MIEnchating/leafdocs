"use client";

import { Check, Clipboard, Code2 } from "@/components/icons";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollArea } from "./scroll-area";
import { useTheme } from "./theme-provider";
import { isDarkTheme } from "@/lib/themes";
import { copyText } from "@/lib/clipboard";
import "./code-block.css";

const HighlightedCode = lazy(async () => {
  const { useShikiHighlighter } = await import("react-shiki");
  return {
    default: function HighlightedCode({ code, language, theme, fallback }: { code: string; language: string; theme: string; fallback: ReactNode }) {
      const highlighted = useShikiHighlighter(code, language, theme, { engine: "javascript", showLineNumbers: true, tabindex: -1 });
      // Keep the plain block in place while Shiki loads the language grammar.
      return highlighted ? <div className="code-highlight rs-root not-prose">{highlighted}</div> : fallback;
    },
  };
});

function PlainCode({ code }: { code: string }) {
  const lines = code.split("\n");
  return <div className="code-highlight"><pre className="code-plain"><code>{lines.map((line, index) => <span className="plain-line" key={index}>{line}{index < lines.length - 1 ? "\n" : ""}</span>)}</code></pre></div>;
}

function languageName(value: string) {
  const normalized = value.toLowerCase();
  if (["sh", "shell", "shellscript"].includes(normalized)) return "bash";
  if (["md", "markdown"].includes(normalized)) return "markdown";
  if (["text", "plain", "code"].includes(normalized)) return "text";
  return normalized;
}

export function CodeBlock({ code, language = "code" }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [visible, setVisible] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const reset = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { siteTheme, preferencesReady } = useTheme();
  const theme = isDarkTheme(siteTheme) ? "min-dark" : "github-light";

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "240px" });
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => clearTimeout(reset.current), []);

  async function copy() {
    if (!container.current) return;
    try {
      await copyText(code, container.current);
      setCopyError(false);
      setCopied(true);
      clearTimeout(reset.current);
      reset.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  const plain = <PlainCode code={code} />;
  return <div className="code-block code-block-modern" ref={container}>
    <div className="code-core"><div className="code-toolbar"><Code2 size={16} /><span className="code-language">{language}</span><button type="button" className="code-copy" onClick={copy} aria-label={copied ? "已复制代码" : copyError ? "重试复制代码" : "复制代码"}>{copied ? <Check size={14} /> : <Clipboard size={14} />}<span aria-live="polite">{copied ? "已复制" : copyError ? "重试复制" : "复制"}</span></button></div>
    <ScrollArea className="code-scroll-area" orientation="horizontal" role="region" aria-label="代码，可横向滚动" tabIndex={0}>{visible && preferencesReady ? <Suspense fallback={plain}><HighlightedCode code={code} language={languageName(language)} theme={theme} fallback={plain} /></Suspense> : plain}</ScrollArea></div>
  </div>;
}
