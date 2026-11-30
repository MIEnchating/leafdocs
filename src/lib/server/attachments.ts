import { openAsBlob } from "node:fs";
import { attachmentName, attachmentUrl, encodedAttachmentName, MAX_ATTACHMENT_MB, MAX_ATTACHMENT_SIZE, parseAttachmentUrl } from "../attachments";
import { prisma } from "./db";
import { HttpError } from "./http";
import { readUploadFile, storedUploadPath, writeStoredUpload } from "./upload-storage";

export async function writeAttachment(bytes: Uint8Array, name: string) {
  const { id, target } = await writeStoredUpload(bytes, { folder: "attachments" });
  return { url: attachmentUrl(id, name), target };
}

export async function saveAttachment(request: Request) {
  const file = await readUploadFile(request, MAX_ATTACHMENT_SIZE, "附件", `附件大小需在 ${MAX_ATTACHMENT_MB} MB 以内。`);
  const name = attachmentName(file.name);
  const { url } = await writeAttachment(new Uint8Array(await file.arrayBuffer()), name);
  return { url, name };
}

export async function isPublishedAttachment(url: string, origin: string) {
  const absolute = new URL(url, origin).href;
  const [result] = await prisma.$queryRaw<{ visible: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM "Document"
      WHERE "publishedAt" IS NOT NULL
        AND (
          jsonb_path_exists("publishedContent", '$.**.url ? (@ == $relative || @ == $absolute)'::jsonpath,
            jsonb_build_object('relative', ${url}::text, 'absolute', ${absolute}::text))
          OR jsonb_path_exists("publishedContent", '$.**.href ? (@ == $relative || @ == $absolute)'::jsonpath,
            jsonb_build_object('relative', ${url}::text, 'absolute', ${absolute}::text))
        )
    ) AS visible
  `;
  return result.visible;
}

export async function openAttachment(url: string): Promise<Blob> {
  const attachment = parseAttachmentUrl(url);
  if (!attachment) throw new HttpError(404, "附件不存在或尚未发布。");
  try {
    return await openAsBlob(storedUploadPath(attachment.id, "attachments"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new HttpError(404, "附件不存在或尚未发布。");
    throw error;
  }
}

export async function serveAttachment(url: string, name: string, head: boolean) {
  const file = await openAttachment(url);
  return new Response(head ? null : file.stream(), { headers: {
    "Content-Type": "application/octet-stream",
    "Content-Length": String(file.size),
    "Content-Disposition": `attachment; filename="download"; filename*=UTF-8''${encodedAttachmentName(name)}`,
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  } });
}
