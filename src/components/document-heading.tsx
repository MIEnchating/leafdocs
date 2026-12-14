import { parseIcon } from "@/lib/icon-options";
import type { ReactNode } from "react";
import { DocumentIcon } from "./document-icon";

export function DocumentHeading({ title, icon, children }: { title: string; icon: string; children?: ReactNode }) {
  return <header className="article-header">
    <div className="article-title">
      {parseIcon(icon).color && <span className="article-icon" aria-hidden="true"><DocumentIcon icon={icon} size={26} /></span>}
      <h1>{title}</h1>
    </div>
    {children && <div className="article-meta">{children}</div>}
  </header>;
}
