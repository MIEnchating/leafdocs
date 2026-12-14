import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { parseIcon } from "@/lib/icon-options";
import { DocumentIcon } from "@/components/document-icon";
import { DocumentContent } from "@/components/document-content";
import { ReaderLayout } from "@/components/reader-layout";
import { documentTreeOrder } from "@/lib/document-tree";
import { documentOutline } from "@/lib/document-outline";
import { getPublishedDocument, getPublishedDocuments } from "@/lib/server/published-documents";
import { getSiteSettings } from "@/lib/server/site-settings";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [doc, settings] = await Promise.all([getPublishedDocument((await params).slug), getSiteSettings()]);
  if (!doc) return { title: "文档未找到" };
  return { title: doc.title === settings.title ? { absolute: doc.title } : doc.title };
}

export default async function DocumentPage({ params }: Props) {
  const [doc, documents] = await Promise.all([getPublishedDocument((await params).slug), getPublishedDocuments()]);
  if (!doc) notFound();
  const entries = documentTreeOrder(documents);
  const index = entries.findIndex(item => item.document.id === doc.id);
  const previous = entries[index - 1]?.document;
  const next = entries[index + 1]?.document;
  const headings = documentOutline(doc.content);
  const header = <header className="reader-header">
    <div className="flex items-center gap-3">
      {parseIcon(doc.icon).color && <span className="article-icon" aria-hidden="true"><DocumentIcon icon={doc.icon} size={26} /></span>}
      <h1>{doc.title}</h1>
    </div>
    <time className="reader-updated" dateTime={doc.publishedAt}>更新于 {new Date(doc.publishedAt).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai", dateStyle: "long" })}</time>
  </header>;
  return <ReaderLayout key={doc.id} items={headings} header={header}>
      <DocumentContent content={doc.content} />
      {(previous || next) && <nav className="article-pagination" aria-label="相邻文档">
        {previous && <Link href={`/docs/${previous.slug}`} className="pagination-previous" rel="prev"><span><ArrowLeft size={16} />上一篇</span><strong>{previous.title}</strong></Link>}
        {next && <Link href={`/docs/${next.slug}`} className="pagination-next" rel="next"><span>下一篇<ArrowRight size={16} /></span><strong>{next.title}</strong></Link>}
      </nav>}
  </ReaderLayout>;
}
