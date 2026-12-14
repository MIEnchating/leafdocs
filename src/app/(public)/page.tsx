import { documentOutline } from "@/lib/document-outline";
import { documentTreeOrder } from "@/lib/document-tree";
import { LibraryBrowser, type LibraryEntry } from "@/components/library-browser";
import { getPublishedDocument, getPublishedDocuments, getPublishedExcerpts } from "@/lib/server/published-documents";
import { getSiteSettings } from "@/lib/server/site-settings";

export default async function HomePage() {
  const [documents, excerpts, site] = await Promise.all([getPublishedDocuments(), getPublishedExcerpts(), getSiteSettings()]);
  const entries = documentTreeOrder(documents);
  // Only the opening guide needs deep links. Other rows use the short published excerpts.
  const guide = entries.length ? await getPublishedDocument(entries[0].document.slug) : null;
  const sections = guide ? documentOutline(guide.content).filter(item => !item.depth).slice(0, 4) : [];
  const documentsById = new Map(documents.map(document => [document.id, document]));
  const categoryById = new Map<string, { id: string; title: string }>();
  const libraryEntries: LibraryEntry[] = entries.map(({ document }) => {
    let root = document;
    const seen = new Set([root.id]);
    while (root.parentId && documentsById.has(root.parentId) && !seen.has(root.parentId)) {
      seen.add(root.parentId);
      root = documentsById.get(root.parentId)!;
    }
    categoryById.set(root.id, { id: root.id, title: root.title });
    return {
      id: document.id,
      title: document.title,
      slug: document.slug,
      icon: document.icon,
      publishedAt: document.publishedAt,
      excerpt: excerpts.get(document.id) ?? "",
      categoryId: root.id,
    };
  });
  const categoryCounts = new Map<string, number>();
  for (const entry of libraryEntries) categoryCounts.set(entry.categoryId, (categoryCounts.get(entry.categoryId) ?? 0) + 1);
  const categories = [...categoryById.values()].map(category => ({ ...category, count: categoryCounts.get(category.id) ?? 0 }));

  return (
    <div className="home-page">
      <header className="library-header">
        <div className="library-intro">
          <h1>{site.title}</h1>
          {site.description && <p>{site.description}</p>}
        </div>
        <div className="ink-landscape" aria-hidden="true" />
      </header>
      <LibraryBrowser entries={libraryEntries} categories={categories} sections={sections} />
    </div>
  );
}
