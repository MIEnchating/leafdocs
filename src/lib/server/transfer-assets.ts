import { MAX_ATTACHMENT_SIZE, parseAttachmentUrl } from "../attachments";
import { MAX_TRANSFER_BYTES, type DocumentArchive } from "../transfer";
import { openAttachment, writeAttachment } from "./attachments";
import { HttpError } from "./http";
import { imageType, MAX_IMAGE_SIZE, parseImageUrl, readImage, writeImage, type ImageExtension } from "./uploads";

type ArchiveAsset = { data: Buffer; attachmentName: string } | { data: Buffer; extension: ImageExtension };

export function isArchiveAssetUrl(url: string) {
  return parseImageUrl(url) !== null || parseAttachmentUrl(url) !== null;
}

export function relativeAttachmentUrl(url: string): string {
  if (url.startsWith("/") || !process.env.APP_URL) return url;
  try {
    const link = new URL(url);
    if (link.origin === new URL(process.env.APP_URL).origin && !link.search && !link.hash && parseAttachmentUrl(link.pathname)) return link.pathname;
  } catch { /* Leave external or malformed links as authored. */ }
  return url;
}

// Only URL fields are rewritten; literal examples inside code blocks stay intact.
export function mapUrls(value: unknown, visit: (url: string) => string, depth = 0): unknown {
  if (depth > 50) throw new HttpError(400, "文档数据嵌套过深。");
  if (Array.isArray(value)) return value.map(item => mapUrls(item, visit, depth + 1));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key,
    (key === "url" || key === "href") && typeof item === "string" ? visit(item) : mapUrls(item, visit, depth + 1),
  ]));
}

export async function includeArchiveAssets(archive: DocumentArchive) {
  let bytes = Buffer.byteLength(JSON.stringify(archive));
  const urls = new Set<string>();
  for (const doc of archive.documents) mapUrls(doc.content, url => { if (isArchiveAssetUrl(url)) urls.add(url); return url; });
  for (const url of urls) {
    if (bytes > MAX_TRANSFER_BYTES) throw new HttpError(413, "导出文件超过 25 MB，请分篇导出。");
    let data: string;
    try {
      const image = parseImageUrl(url);
      const bytes = image ? (await readImage(image.filename)).bytes : Buffer.from(await (await openAttachment(url)).arrayBuffer());
      data = bytes.toString("base64");
    } catch {
      throw new HttpError(409, "文档引用的文件缺失或无法读取，请修复后重新导出。");
    }
    const asset = { url, data };
    bytes += Buffer.byteLength(JSON.stringify(asset)) + 1;
    archive.assets.push(asset);
  }
  if (bytes > MAX_TRANSFER_BYTES || archive.assets.length > 500) throw new HttpError(413, "导出文件过大，请分篇导出。");
}

export function decodeArchiveAssets(archive: Pick<DocumentArchive, "documents" | "assets">) {
  const assets = new Map<string, ArchiveAsset>();
  for (const asset of archive.assets) {
    if (assets.has(asset.url)) throw new HttpError(400, "导入文件包含重复资源。");
    const data = Buffer.from(asset.data, "base64");
    const attachment = parseAttachmentUrl(asset.url);
    if (!data.length || data.length > (attachment ? MAX_ATTACHMENT_SIZE : MAX_IMAGE_SIZE) || data.toString("base64") !== asset.data) {
      throw new HttpError(400, "上传文件的编码或大小不正确。");
    }
    if (attachment) {
      assets.set(asset.url, { data, attachmentName: attachment.name });
    } else {
      const extension = parseImageUrl(asset.url)!.extension;
      if (imageType(data) !== extension) throw new HttpError(400, "图片内容与文件类型不匹配。");
      assets.set(asset.url, { data, extension });
    }
  }
  // Check portability before any documents or files are created.
  for (const doc of archive.documents) mapUrls(doc.content, url => {
    if (isArchiveAssetUrl(url) && !assets.has(url)) throw new HttpError(400, "导入文件缺少文档引用的图片或附件。");
    return url;
  });
  return assets;
}

export async function stageArchiveAssets(assets: Map<string, ArchiveAsset>, createdFiles: string[]) {
  const assetUrls = new Map<string, string>();
  for (const [originalUrl, asset] of assets) {
    const { target, url } = "attachmentName" in asset
      ? await writeAttachment(asset.data, asset.attachmentName)
      : await writeImage(asset.data, asset.extension);
    createdFiles.push(target);
    assetUrls.set(originalUrl, url);
  }
  return assetUrls;
}
