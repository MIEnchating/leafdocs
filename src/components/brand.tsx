"use client";
import Link, { type LinkProps } from "next/link";
import { useSiteSettings } from "./site-provider";
import { DocumentIcon } from "./document-icon";

export function Brand({ href = "/", onNavigate, prefetch }: Partial<Pick<LinkProps, "href" | "onNavigate" | "prefetch">>) {
  const site = useSiteSettings();
  return <Link className="brand" href={href} scroll={false} prefetch={prefetch} onNavigate={onNavigate} aria-label={`${site.title}首页`} title={site.title}>
    <span className="brand-mark" aria-hidden="true"><DocumentIcon icon={site.icon} size={23} weight="bold" /></span>
    <span className="brand-title">{site.title}</span>
  </Link>;
}
