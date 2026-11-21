"use client";

import { useState } from "react";
import { siteThemes } from "@/lib/themes";
import { Check, Code2, Palette, X } from "./icons";
import { SurfaceDialog } from "./surface-dialog";
import { useTheme } from "./theme-provider";

const codeThemes = [
  ["auto", "跟随主题"],
  ["paper", "纸白"],
  ["forest", "深墨"],
  ["midnight", "炭黑"],
] as const;

export function AppearancePicker({ showLabel = false }: { showLabel?: boolean }) {
  const [open, setOpen] = useState(false);
  const { siteTheme, codeTheme, setSiteTheme, setCodeTheme, preferencesReady } = useTheme();

  return (
    <>
      <button
        className="theme-trigger"
        disabled={!preferencesReady}
        aria-label="切换主题"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="切换主题"
        onClick={() => setOpen(true)}
      >
        <Palette size={19} />{showLabel && <span>外观</span>}
      </button>
      <SurfaceDialog open={open} onClose={() => setOpen(false)} label="主题选择" className="theme-dialog">
        <div className="panel-heading">
          <h2>页面外观</h2>
          <button className="icon-button" aria-label="关闭主题选择" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <div className="theme-options" role="group" aria-label="网站主题">
          {siteThemes.map(([value, label, hint]) => (
            <button key={value} aria-pressed={siteTheme === value} className="theme-option" onClick={() => setSiteTheme(value)}>
              <span className="theme-swatch" data-palette={value} aria-hidden="true">
                <i /><i /><i />
              </span>
              <span className="theme-option-label"><strong>{label}</strong><small>{hint}</small></span>
              {siteTheme === value && <Check className="theme-check" size={16} weight="bold" />}
            </button>
          ))}
        </div>
        <fieldset className="code-theme-field">
          <legend><Code2 size={17} />代码配色</legend>
          <div className="code-options">
            {codeThemes.map(([value, label]) => (
              <button key={value} className={`code-option code-option-${value}`} aria-pressed={codeTheme === value} onClick={() => setCodeTheme(value)}>
                <span className="code-option-dot" aria-hidden="true" />{label}
              </button>
            ))}
          </div>
        </fieldset>
      </SurfaceDialog>
    </>
  );
}
