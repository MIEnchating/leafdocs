"use client";

import { useState } from "react";
import { siteThemes } from "@/lib/themes";
import { Check, Moon, Sun, X } from "./icons";
import { SurfaceDialog } from "./surface-dialog";
import { useTheme } from "./theme-provider";

export function AppearancePicker({ showLabel = false }: { showLabel?: boolean }) {
  const [open, setOpen] = useState(false);
  const { siteTheme, setSiteTheme } = useTheme();

  return (
    <>
      <button
        className="theme-trigger"
        aria-label="切换主题"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="切换主题"
        onClick={() => setOpen(true)}
      >
        {siteTheme === "graphite" ? <Moon size={18} /> : <Sun size={18} />}{showLabel && <span>外观</span>}
      </button>
      <SurfaceDialog open={open} onClose={() => setOpen(false)} label="主题选择" className="theme-dialog">
        <div className="panel-heading">
          <h2>外观</h2>
          <button className="icon-button" aria-label="关闭主题选择" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <div className="theme-options" role="group" aria-label="网站主题">
          {siteThemes.map(([value, label]) => (
            <button key={value} aria-pressed={siteTheme === value} className="theme-option" onClick={() => setSiteTheme(value)}>
              {value === "graphite" ? <Moon size={18} /> : <Sun size={18} />}
              <span>{label}</span>
              {siteTheme === value && <Check className="theme-check" size={16} weight="bold" />}
            </button>
          ))}
        </div>
      </SurfaceDialog>
    </>
  );
}
