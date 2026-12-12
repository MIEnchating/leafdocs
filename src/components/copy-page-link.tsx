"use client";

import { useEffect, useRef, useState } from "react";
import { copyText } from "@/lib/clipboard";
import { Check, LinkIcon } from "./icons";

export function CopyPageLink() {
  const container = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    if (!container.current) return;
    try {
      await copyText(window.location.href, container.current);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2200);
  }

  return <span className="copy-page-link" ref={container}>
    <button type="button" onClick={copy} aria-label="复制文档链接" data-status={status}>
      {status === "copied" ? <Check size={16} /> : <LinkIcon size={16} />}
      <span aria-live="polite">{status === "copied" ? "已复制" : status === "error" ? "复制失败" : "复制链接"}</span>
    </button>
  </span>;
}
