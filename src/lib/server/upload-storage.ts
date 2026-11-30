import { randomBytes } from "node:crypto";
import { mkdir, open, unlink } from "node:fs/promises";
import path from "node:path";
import { HttpError, readBytes } from "./http";

const uploadDirectory = path.resolve(process.cwd(), ".data/uploads");

export function storedUploadPath(filename: string, folder?: "attachments") {
  return path.join(uploadDirectory, folder ?? "", filename);
}

export async function writeStoredUpload(bytes: Uint8Array, options: { extension?: string; folder?: "attachments" } = {}) {
  const id = randomBytes(24).toString("hex");
  const filename = options.extension ? `${id}.${options.extension}` : id;
  const target = storedUploadPath(filename, options.folder);
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });

  const file = await open(target, "wx", 0o600);
  try {
    try {
      await file.writeFile(bytes);
    } finally {
      await file.close();
    }
  } catch (error) {
    await unlink(target).catch(() => {});
    throw error;
  }
  return { id, filename, target };
}

export async function readUploadFile(request: Request, limit: number, label: string, limitMessage: string): Promise<File> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;")) throw new HttpError(415, "请使用文件上传表单。");
  const bytes = await readBytes(request, limit + 64 * 1024);
  let form: FormData;
  try {
    form = await new Response(new Uint8Array(bytes), { headers: { "content-type": contentType } }).formData();
  } catch {
    throw new HttpError(400, "上传表单不正确。");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, `请选择${label}。`);
  if (!file.size || file.size > limit) throw new HttpError(413, limitMessage);
  return file;
}
