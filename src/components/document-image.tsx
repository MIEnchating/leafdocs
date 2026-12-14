"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ArrowsOut, Minus } from "@phosphor-icons/react/dist/ssr";
import { Plus, X } from "./icons";
import { SurfaceDialog } from "./surface-dialog";

const scales = [1, 1.5, 2, 3, 4];

export function DocumentImage({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const [ratio, setRatio] = useState(1);
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const center = useRef({ x: .5, y: .5 });

  function zoom(next: number) {
    const view = stage.current;
    if (!view || next === level) return;
    center.current = {
      x: (view.scrollLeft + view.clientWidth / 2) / view.scrollWidth,
      y: (view.scrollTop + view.clientHeight / 2) / view.scrollHeight,
    };
    setLevel(next);
  }

  useLayoutEffect(() => {
    const view = stage.current;
    if (!view) return;
    view.scrollLeft = center.current.x * view.scrollWidth - view.clientWidth / 2;
    view.scrollTop = center.current.y * view.scrollHeight - view.clientHeight / 2;
  }, [level]);

  function close() {
    setOpen(false);
    setLevel(0);
    drag.current = null;
  }

  if (failed) {
    return <span className="document-image-error" role="img" aria-label="图片加载失败">图片加载失败</span>;
  }
  return <>
    <button type="button" className="document-image-trigger" aria-label={`放大查看：${alt}`} aria-haspopup="dialog"
      onClick={() => setOpen(true)}>
      <img src={url} alt={alt} loading="lazy" onError={() => setFailed(true)} />
      <span aria-hidden="true"><ArrowsOut size={17} /></span>
    </button>
    <SurfaceDialog open={open} onClose={close} label="图片预览" className="image-preview">
      {open && <>
        <div className="image-preview-header">
          <span>{alt}</span>
          <button type="button" aria-label="关闭图片预览" onClick={close}><X size={21} weight="regular" /></button>
        </div>
        <div ref={stage} className="image-preview-stage" tabIndex={0} role="region" aria-label="图片查看区域"
          onClick={event => { if (event.target === event.currentTarget) close(); }}
          onPointerDown={event => {
            if (!level || event.pointerType !== "mouse" || event.button !== 0 || event.target === event.currentTarget) return;
            const view = event.currentTarget;
            (event.target as HTMLElement).setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX + view.scrollLeft, y: event.clientY + view.scrollTop };
          }}
          onPointerMove={event => {
            if (!drag.current) return;
            event.currentTarget.scrollLeft = drag.current.x - event.clientX;
            event.currentTarget.scrollTop = drag.current.y - event.clientY;
          }}
          onLostPointerCapture={() => { drag.current = null; }}>
          <img src={url} alt={alt} draggable={false} data-zoomed={level > 0}
            onLoad={({ currentTarget }) => setRatio(currentTarget.naturalWidth / currentTarget.naturalHeight)}
            style={{ width: `calc(min(100cqw, ${100 * ratio}cqh) * ${scales[level]})` }}
            onDoubleClick={() => zoom(level ? 0 : 2)} />
        </div>
        <div className="image-preview-controls" role="group" aria-label="图片缩放">
          <button type="button" aria-label="缩小图片" disabled={!level} onClick={() => zoom(level - 1)}><Minus size={18} /></button>
          <button type="button" aria-label="适应窗口" title="适应窗口" onClick={() => zoom(0)}>{scales[level]}×</button>
          <button type="button" aria-label="放大图片" disabled={level === scales.length - 1} onClick={() => zoom(level + 1)}><Plus size={18} weight="regular" /></button>
        </div>
      </>}
    </SurfaceDialog>
  </>;
}
