import { randomBytes, randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { MAX_ATTACHMENT_SIZE } from "../attachments";
import { MAX_TRANSFER_DOCUMENTS, type DocumentArchive, type ImportResult } from "../transfer";
import { prisma } from "./db";
import { HttpError } from "./http";
import {
  decodeArchiveAssets, includeArchiveAssets, isArchiveAssetUrl, mapUrls,
  relativeAttachmentUrl, stageArchiveAssets,
} from "./transfer-assets";
import { documentId, slugValue, titleValue, validateContent } from "./validation";

const archiveSchema = z.object({
  format: z.literal("leafdocs"), version: z.literal(1), exportedAt: z.string().optional(),
  documents: z.array(z.object({
    id: documentId, title: titleValue, slug: slugValue, icon: z.string().min(1).max(32),
    parentId: documentId.nullable(), position: z.number().int().min(0).max(1_000_000),
    content: z.unknown().transform(validateContent),
  }).strict()).min(1).max(MAX_TRANSFER_DOCUMENTS),
  assets: z.array(z.object({ url: z.string().refine(isArchiveAssetUrl, "上传资源地址不正确。"), data: z.string().max(Math.ceil(MAX_ATTACHMENT_SIZE / 3) * 4) }).strict()).max(500),
}).strict();

export async function exportDocuments(id?: string): Promise<DocumentArchive> {
  if (id) documentId.parse(id);
  const documents = await prisma.document.findMany({
    where: id ? { id } : undefined,
    select: { id: true, title: true, slug: true, icon: true, parentId: true, position: true, content: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }], take: MAX_TRANSFER_DOCUMENTS + 1,
  });
  if (!documents.length) throw new HttpError(404, "没有可导出的文档。");
  if (documents.length > MAX_TRANSFER_DOCUMENTS) throw new HttpError(413, "单次最多导出 200 篇文档，请分篇导出。");
  const archive: DocumentArchive = {
    format: "leafdocs", version: 1, exportedAt: new Date().toISOString(),
    documents: documents.map(doc => ({
      ...doc,
      parentId: id ? null : doc.parentId,
      content: mapUrls(doc.content, relativeAttachmentUrl) as unknown[],
    })), assets: [],
  };
  await includeArchiveAssets(archive);
  return archive;
}

export async function importDocuments(input: unknown): Promise<ImportResult> {
  const archive = archiveSchema.parse(input);
  const entries = new Map(archive.documents.map(doc => [doc.id, doc]));
  if (entries.size !== archive.documents.length) throw new HttpError(400, "导入文件包含重复的文档标识。");
  if (new Set(archive.documents.map(doc => doc.slug)).size !== archive.documents.length) throw new HttpError(400, "导入文件包含重复的访问路径。");
  for (const doc of archive.documents) {
    const visited = new Set([doc.id]);
    let parent = doc.parentId;
    while (parent !== null) {
      if (!entries.has(parent)) throw new HttpError(400, "导入文件缺少父文档。");
      if (visited.has(parent)) throw new HttpError(400, "导入目录不能形成循环。");
      if (visited.size >= 30) throw new HttpError(400, "导入目录最多支持 30 层。");
      visited.add(parent); parent = entries.get(parent)!.parentId;
    }
  }
  const assets = decodeArchiveAssets(archive);
  const createdFiles: string[] = [];
  try {
    const assetUrls = await stageArchiveAssets(assets, createdFiles);
    return await prisma.$transaction(async tx => {
      const existing = await tx.document.findMany({ select: { slug: true, publishedSlug: true } });
      const usedSlugs = new Set(existing.flatMap(doc => [doc.slug, ...(doc.publishedSlug ? [doc.publishedSlug] : [])]));
      const ids = new Map(archive.documents.map(doc => [doc.id, randomUUID()]));
      const slugs = new Map<string, string>();
      let renamed = 0;
      for (const doc of archive.documents) {
        let slug = doc.slug;
        if (usedSlugs.has(slug)) {
          renamed++;
          do { slug = `${doc.slug.slice(0, 143)}-${randomBytes(6).toString("hex")}`; } while (usedSlugs.has(slug));
        }
        usedSlugs.add(slug); slugs.set(doc.slug, slug);
      }
      const roots = await tx.document.aggregate({ where: { parentId: null }, _max: { position: true } });
      let rootPosition = (roots._max.position ?? -1) + 1;
      const documents = [...archive.documents].sort((a, b) => a.position - b.position).map(doc => ({
        id: ids.get(doc.id)!, title: doc.title, slug: slugs.get(doc.slug)!, icon: doc.icon,
        parentId: doc.parentId ? ids.get(doc.parentId)! : null,
        position: doc.parentId ? doc.position : rootPosition++,
        content: mapUrls(doc.content, url => {
          if (assetUrls.has(url)) return assetUrls.get(url)!;
          const link = /^\/docs\/([a-z0-9-]+)(#.*)?$/.exec(url);
          return link && slugs.has(link[1]) ? `/docs/${slugs.get(link[1])}${link[2] ?? ""}` : url;
        }) as Prisma.InputJsonValue,
      }));
      await tx.document.createMany({ data: documents });
      await tx.revision.createMany({ data: documents.map(doc => ({ documentId: doc.id, title: doc.title, slug: doc.slug, icon: doc.icon, content: doc.content, version: 1 })) });
      return { count: documents.length, firstId: documents[0].id, renamed };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30_000 });
  } catch (error) {
    await Promise.allSettled(createdFiles.map(file => unlink(file)));
    throw error;
  }
}
