import { readFile } from "node:fs/promises";
import { HttpError } from "./http";
import { readUploadFile, storedUploadPath, writeStoredUpload } from "./upload-storage";

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const mimeTypes = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp" } as const;
export type ImageExtension = keyof typeof mimeTypes;

const imageFilename = /^([a-f0-9]{48})\.(png|jpg|webp|gif)$/;
const imageUrlPrefix = "/api/uploads/";

export function parseImageUrl(url: string) {
  if (!url.startsWith(imageUrlPrefix)) return null;
  const filename = url.slice(imageUrlPrefix.length);
  const match = imageFilename.exec(filename);
  return match ? { filename, extension: match[2] as ImageExtension } : null;
}

export function imageType(bytes: Uint8Array): ImageExtension | null {
  const b = Buffer.from(bytes);
  if (b.length >= 24 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && b.subarray(12, 16).toString("ascii") === "IHDR") return "png";
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9) return "jpg";
  if (b.length >= 13 && ["GIF87a", "GIF89a"].includes(b.subarray(0, 6).toString("ascii"))) return "gif";
  if (b.length >= 16 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" && ["VP8 ", "VP8L", "VP8X"].includes(b.subarray(12, 16).toString("ascii"))) return "webp";
  return null;
}

export async function saveUpload(request: Request): Promise<string> {
  const file = await readUploadFile(request, MAX_IMAGE_SIZE, "图片文件", "图片大小需在 5 MB 以内。");
  const image = new Uint8Array(await file.arrayBuffer());
  const extension = imageType(image);
  if (!extension) throw new HttpError(415, "仅支持 PNG、JPEG、WebP 和 GIF 图片。");
  const { url } = await writeImage(image, extension);
  return url;
}

export async function writeImage(bytes: Uint8Array, extension: ImageExtension) {
  const { filename, target } = await writeStoredUpload(bytes, { extension });
  return { url: imageUrlPrefix + filename, target };
}

export async function readImage(filename: string) {
  const image = parseImageUrl(imageUrlPrefix + filename);
  if (!image) throw new HttpError(404, "图片不存在。");
  let bytes: Buffer;
  try {
    bytes = await readFile(storedUploadPath(image.filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new HttpError(404, "图片不存在。");
    throw error;
  }
  if (imageType(bytes) !== image.extension) throw new HttpError(404, "图片不存在。");
  return { bytes, mimeType: mimeTypes[image.extension] };
}

export async function serveUpload(filename: string): Promise<Response> {
  const { bytes, mimeType } = await readImage(filename);
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": mimeType,
    "Content-Length": String(bytes.length),
    "Content-Disposition": `inline; filename="${filename}"`,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": "public, max-age=31536000, immutable",
  } });
}
