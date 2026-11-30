export const MAX_ATTACHMENT_MB = 15;
export const MAX_ATTACHMENT_SIZE = MAX_ATTACHMENT_MB * 1024 * 1024;

const attachmentPath = /^\/api\/attachments\/([a-f0-9]{48})\/([^/]+)$/;

export function attachmentName(name: string): string {
  const clean = name.toWellFormed().normalize("NFC")
    .replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, "_").trim()
    .replace(/^\.+|[. ]+$/g, "");
  const extension = /\.[a-z0-9]{1,12}$/i.exec(clean)?.[0] ?? "";
  const stem = clean.slice(0, clean.length - extension.length);
  const limited = Array.from(stem).slice(0, 160 - extension.length).join("").trimEnd().replace(/[. ]+$/, "");
  return (limited || "attachment") + extension;
}

export function encodedAttachmentName(name: string): string {
  return encodeURIComponent(name).replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function attachmentUrl(id: string, name: string): string {
  return `/api/attachments/${id}/${encodedAttachmentName(name)}`;
}

export function parseAttachmentUrl(value: unknown): { id: string; name: string } | null {
  if (typeof value !== "string") return null;
  const match = attachmentPath.exec(value);
  if (!match) return null;
  const [, id, encoded] = match;
  try {
    const name = decodeURIComponent(encoded);
    if (name === attachmentName(name) && value === attachmentUrl(id, name)) return { id, name };
  } catch { /* Ignore malformed percent escapes. */ }
  return null;
}
