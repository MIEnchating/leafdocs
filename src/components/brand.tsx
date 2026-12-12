"use client";
import Link from "next/link";
import { useSiteSettings } from "./site-provider";
import { DocumentIcon } from "./document-icon";

export function Brand({ href = "/", onNavigate }: { href?: string; onNavigate?: () => void }) {
  const site = useSiteSettings();
  return <Link className="brand" href={href} scroll={false} onNavigate={onNavigate} aria-label={`${site.title}首页`} title={site.title}>
    <span className="brand-mark" aria-hidden="true"><DocumentIcon icon={site.icon} size={23} weight="bold" /></span>
    <span className="brand-title">{site.title}</span>
  </Link>;
}
