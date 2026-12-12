import { cache } from "react";
import type { Prisma } from "@prisma/client";
import type { PublishedDocument } from "@/lib/types";
import { prisma } from "./db";

const publishedSelect = { id: true, publishedTitle: true, publishedSlug: true, publishedIcon: true, publishedContent: true, publishedAt: true, publishedParentId: true, publishedPosition: true } satisfies Prisma.DocumentSelect;
function published(doc: Prisma.DocumentGetPayload<{ select: typeof publishedSelect }>): PublishedDocument {
  // Every reader field comes from the published snapshot, including navigation.
  return {
    id: doc.id, title: doc.publishedTitle!, slug: doc.publishedSlug!, icon: doc.publishedIcon!,
    content: doc.publishedContent as unknown[], publishedAt: doc.publishedAt!.toISOString(),
    parentId: doc.publishedParentId, position: doc.publishedPosition ?? 0,
  };
}

export const getPublishedDocuments = cache(async () => {
  const docs = await prisma.document.findMany({
    select: { id: true, publishedTitle: true, publishedSlug: true, publishedIcon: true, publishedParentId: true, publishedPosition: true, publishedAt: true },
    where: { publishedAt: { not: null } }, orderBy: [{ publishedPosition: "asc" }, { createdAt: "asc" }],
  });
  return docs.map(doc => ({ id: doc.id, title: doc.publishedTitle!, slug: doc.publishedSlug!, icon: doc.publishedIcon!, parentId: doc.publishedParentId, position: doc.publishedPosition ?? 0, publishedAt: doc.publishedAt!.toISOString() }));
});

export const getPublishedDocument = cache(async (slug: string): Promise<PublishedDocument | null> => {
  const doc = await prisma.document.findFirst({ select: publishedSelect, where: { publishedSlug: slug, publishedAt: { not: null } } });
  return doc ? published(doc) : null;
});

// Only the home page needs excerpts. Keep full article bodies out of the navigation query.
export async function getPublishedExcerpts() {
  const rows = await prisma.$queryRaw<{ id: string; excerpt: string }[]>`
    SELECT "id", left("publishedText", 180) AS excerpt
    FROM "Document"
    WHERE "publishedAt" IS NOT NULL
  `;
  return new Map(rows.map(({ id, excerpt }) => {
    const sentence = excerpt.match(/^.{16,}?(?:[。！？]|[.!?](?=\s|$))/u);
    return [id, sentence?.[0] ?? excerpt];
  }));
}

export async function searchPublishedDocuments(query: string) {
  const q = query.trim().slice(0, 120);
  if (!q) return [];
  const docs = await prisma.$queryRaw<{ id: string; title: string; slug: string; body: string }[]>`
    SELECT "id", "publishedTitle" AS title, "publishedSlug" AS slug, "publishedText" AS body
    FROM "Document"
    CROSS JOIN (SELECT lower(${q}::text) AS term) AS search
    WHERE "publishedAt" IS NOT NULL
      AND "publishedTitle" IS NOT NULL
      AND "publishedSlug" IS NOT NULL
      AND (strpos(lower("publishedTitle"), term) > 0 OR strpos(lower("publishedText"), term) > 0)
    ORDER BY CASE
      WHEN lower("publishedTitle") = term THEN 0
      WHEN strpos(lower("publishedTitle"), term) > 0 THEN 1
      ELSE 2
    END, "publishedPosition", "createdAt"
    LIMIT 20
  `;
  const term = q.toLowerCase();
  return docs.map((doc) => {
    const index = doc.body.toLowerCase().indexOf(term);
    const start = Math.max(0, index - 45);
    const excerpt = (start > 0 ? "…" : "") + doc.body.slice(start, start + 160) + (doc.body.length > start + 160 ? "…" : "");
    return { id: doc.id, title: doc.title, slug: doc.slug, excerpt };
  });
}
