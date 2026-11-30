import Link from "next/link";
import { ChevronRight, FileText } from "@/components/icons";
import { DocumentIcon } from "@/components/document-icon";
import { PublicSearchButton } from "@/components/public-shell";
import { documentTreeOrder } from "@/lib/document-tree";
import { getPublishedDocuments } from "@/lib/server/published-documents";
import { getSiteSettings } from "@/lib/server/site-settings";

const shortDate = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "Asia/Shanghai" });
const fullDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "long", timeZone: "Asia/Shanghai" });

export default async function HomePage() {
  const [documents, site] = await Promise.all([getPublishedDocuments(), getSiteSettings()]);
  const entries = documentTreeOrder(documents);
  const recent = [...documents].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 3);

  return (
    <div className="home-page">
      <header className="library-header">
        <div className="library-intro">
          <h1>{site.title}</h1>
          {site.description && <p>{site.description}</p>}
        </div>
        <PublicSearchButton className="library-search" />
      </header>
      <div className="library-body">
        <section className="library-section" aria-labelledby="guides-heading">
          <div className="section-heading">
            <h2 id="guides-heading">全部文档</h2>
            <span>{documents.length} 篇</span>
          </div>
          {entries.length ? (
            <ul className="library-list">
              {entries.map(({ document, depth }) => (
                <li key={document.id}>
                  <Link href={`/docs/${document.slug}`} className="library-document">
                    <span className="library-document-copy" style={{ paddingInlineStart: Math.min(depth, 4) * 15 }}>
                      <span className="library-document-icon" aria-hidden="true"><DocumentIcon icon={document.icon} size={19} /></span>
                      <span className="library-document-title">{document.title}</span>
                    </span>
                    <ChevronRight size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-docs">
              <FileText size={22} /><p>暂无已发布文档</p>
              <Link className="text-link" href="/admin">进入工作台</Link>
            </div>
          )}
        </section>
        {recent.length > 0 && (
          <section className="library-recent" aria-labelledby="recent-heading">
            <h2 id="recent-heading">最近更新</h2>
            <ul>
              {recent.map(document => (
                <li key={document.id}>
                  <Link href={`/docs/${document.slug}`}>
                    <span className="library-recent-icon" aria-hidden="true"><DocumentIcon icon={document.icon} size={17} /></span>
                    <strong>{document.title}</strong>
                    <time dateTime={document.publishedAt} title={fullDate.format(new Date(document.publishedAt))}>
                      {shortDate.format(new Date(document.publishedAt))}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
