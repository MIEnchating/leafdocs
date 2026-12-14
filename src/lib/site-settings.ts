import { parseIcon } from "./icon-options";

export type SiteSettings = { title: string; icon: string; faviconUrl: string; description: string; version: number };
export const defaultSiteSettings: SiteSettings = {
  title: "文档中心", icon: "book", faviconUrl: "", description: "使用指南、操作说明与常见问题。", version: 1,
};

export const faviconUrlLimit = 2048;
export const faviconUrlHint = "请输入 HTTP、HTTPS 图片地址或以 / 开头的站内路径。";

export function validFaviconUrl(value: string) {
  if (!value) return true;
  if (value.length > faviconUrlLimit || /[\s\\]/.test(value)) return false;
  if (value.startsWith("/")) return value.length > 1 && !value.startsWith("//");
  if (!/^https?:\/\/[^/]/i.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password;
}

export function siteFavicon({ faviconUrl, icon }: SiteSettings) {
  return faviconUrl || `/site-icons/${parseIcon(icon).name}.png`;
}
