"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SurfaceDialog } from "../surface-dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { IconPicker } from "../ui/icon-picker";
import { useConfirm } from "../ui/confirm-provider";
import { useSiteSettings } from "../site-provider";
import { faviconUrlHint, faviconUrlLimit, siteFavicon, validFaviconUrl, type SiteSettings } from "@/lib/site-settings";
import { X } from "../icons";

function FaviconPreview({ src, custom }: { src: string; custom: boolean }) {
  const [ready, setReady] = useState(!custom);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!custom) return;
    const timer = setTimeout(() => setReady(true), 350);
    return () => clearTimeout(timer);
  }, [custom]);
  if (failed) return <span role="status" className="favicon-warning">无法预览，请检查图片地址。</span>;
  return <span className="favicon-preview">
    {ready && <img src={src} alt="标签页图标预览" referrerPolicy="no-referrer" width={18} height={18} onError={() => setFailed(true)} />}
  </span>;
}

export function SiteSettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const site = useSiteSettings();
  const [draft, setDraft] = useState(site);
  const [baseline, setBaseline] = useState(site);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const confirm = useConfirm();
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true); setError("");
    fetch("/api/settings", { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!controller.signal.aborted) { setDraft(data); setBaseline(data); }
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [open]);
  const faviconUrl = draft.faviconUrl.trim();
  const valid = validFaviconUrl(faviconUrl);
  const preview = siteFavicon({ ...draft, faviconUrl });
  const dirty = draft.title !== baseline.title || draft.icon !== baseline.icon || faviconUrl !== baseline.faviconUrl || draft.description !== baseline.description;
  async function close() {
    if (saving) return;
    if (dirty && !await confirm({ title: "放弃站点设置修改？", description: "尚未保存的名称、图标和简介将被放弃。", confirmLabel: "放弃修改" })) return;
    onClose();
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (saving || loading || !dirty || !valid) return;
    setSaving(true); setError("");
    try {
      const { title, icon, description, version } = draft;
      const response = await fetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, icon, faviconUrl, description, version }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setBaseline(result as SiteSettings); router.refresh(); onClose();
    } catch (error) { setError(error instanceof Error ? error.message : "保存失败"); }
    finally { setSaving(false); }
  }
  return <SurfaceDialog open={open} onClose={() => void close()} label="站点设置" className="site-settings-dialog">
    <header className="panel-heading"><h2>站点设置</h2><button className="icon-button" aria-label="关闭站点设置" onClick={() => void close()} disabled={saving}><X size={18} /></button></header>
    <form onSubmit={save} className="site-settings-form">
      <div className="site-identity-fields">
        <div className="site-icon-field">
          <span>站点图标</span>
          <IconPicker label="站点图标" showChevron value={draft.icon} onChange={icon => setDraft(value => ({ ...value, icon }))} disabled={loading || saving} />
        </div>
        <label>文档站名称<Input autoFocus aria-label="文档站名称" value={draft.title} onChange={event => setDraft(value => ({ ...value, title: event.target.value }))} maxLength={60} required disabled={loading || saving} /></label>
      </div>
      <div className="favicon-field">
        <div className="flex items-center justify-between">
          <label htmlFor="favicon-url">浏览器标签页图标 URL</label>
          {draft.faviconUrl && <button type="button" disabled={loading || saving} onClick={() => setDraft(value => ({ ...value, faviconUrl: "" }))}>恢复默认</button>}
        </div>
        <Input id="favicon-url" inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://example.com/favicon.ico"
          aria-describedby="favicon-hint" aria-invalid={!valid} maxLength={faviconUrlLimit} value={draft.faviconUrl}
          onChange={event => setDraft(value => ({ ...value, faviconUrl: event.target.value }))} disabled={loading || saving} />
        <div id="favicon-hint" className="favicon-hint">
          {!valid ? <span role="alert" className="ui-form-error">{faviconUrlHint}</span> : <>
            {open && !loading && <FaviconPreview key={preview} src={preview} custom={!!faviconUrl} />}
            <span>留空使用站点图标。支持图片网址或站内路径。</span>
          </>}
        </div>
      </div>
      <label>站点简介<textarea aria-label="站点简介" rows={3} value={draft.description} onChange={event => setDraft(value => ({ ...value, description: event.target.value }))} maxLength={240} disabled={loading || saving} /></label>
      {error && <p role="alert" className="ui-form-error">{error}</p>}
      <div className="ui-dialog-actions"><Button type="button" variant="outline" onClick={() => void close()} disabled={saving}>取消</Button><Button type="submit" disabled={loading || saving || !dirty || !valid}>{saving ? "正在保存…" : "保存设置"}</Button></div>
    </form>
  </SurfaceDialog>;
}
