"use client";

import { useState } from "react";
import { documentIcons, formatIcon, iconColors, iconSurface, parseIcon } from "@/lib/icon-options";
import { DocumentIcon } from "../document-icon";
import { Check, ChevronDown } from "../icons";
import { Popover } from "./popover";

export function IconPicker({ value, onChange, label = "文档图标", disabled, showChevron }: {
  value: string; onChange: (value: string) => void; label?: string; disabled?: boolean; showChevron?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { name, color } = parseIcon(value);
  return <Popover open={open} onOpenChange={setOpen} label={label} trigger={
    <button type="button" className="ui-icon-picker-trigger" aria-label={label} title={`${label}与颜色`} disabled={disabled} style={iconSurface(value)}>
      <DocumentIcon icon={value} size={24} weight="duotone" />
      {showChevron && <ChevronDown size={14} weight="regular" />}
    </button>
  }>
    <div className="ui-popover-heading">{label}</div>
    <div className="ui-icon-grid">
      {documentIcons.map(([icon, title]) => <button type="button" key={icon} className="ui-icon-choice"
        aria-label={title} title={title} aria-pressed={name === icon}
        onClick={() => onChange(formatIcon(icon, color))}>
        <DocumentIcon icon={formatIcon(icon, color)} size={22} />
      </button>)}
    </div>
    <div className="ui-popover-heading">图标颜色</div>
    <div className="ui-color-grid" role="group" aria-label="图标颜色">
      {iconColors.map(([id, title, ink]) => <button type="button" key={id} aria-label={title} title={title}
        aria-pressed={color === id} style={{ color: ink || undefined }}
        onClick={() => onChange(formatIcon(name, id))}>
        <span>{color === id && <Check weight="bold" size={13} />}</span>
      </button>)}
    </div>
    <div className="ui-picker-footer">
      <button type="button" onClick={() => setOpen(false)}>完成</button>
    </div>
  </Popover>;
}
