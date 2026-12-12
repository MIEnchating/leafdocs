import Link from "next/link";
import { ArrowUpRight, FileText } from "@/components/icons";
import { DocumentIcon } from "@/components/document-icon";
import { documentTreeOrder } from "@/lib/document-tree";
import { getPublishedDocuments, getPublishedExcerpts } from "@/lib/server/published-documents";
import { getSiteSettings } from "@/lib/server/site-settings";

const shortDate = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "Asia/Shanghai" });
const fullDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "long", timeZone: "Asia/Shanghai" });

export default async function HomePage() {
  const [documents, excerpts, site] = await Promise.all([getPublishedDocuments(), getPublishedExcerpts(), getSiteSettings()]);
  const entries = documentTreeOrder(documents);
  const recent = [...documents].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 3);

  return (
    <div className="home-page">
      <header className="library-header">
        <h1>{site.title}</h1>
        {site.description && <p>{site.description}</p>}
      </header>
      <div className="library-body">
        <section className="library-section" aria-labelledby="guides-heading">
          <h2 id="guides-heading">全部文档</h2>
          {entries.length ? (
            <ul className="library-list">
              {entries.map(({ document }) => (
                <li key={document.id}>
                  <Link href={`/docs/${document.slug}`} className="library-document" aria-label={document.title} title={document.title}>
                    <span className="library-document-icon" aria-hidden="true">
                      <DocumentIcon icon={document.icon} size={21} weight="bold" />
                      <ArrowUpRight size={17} weight="regular" />
                    </span>
                    <span className="library-document-copy">
                      <span className="library-document-title">{document.title}</span>
                      <span className="library-document-excerpt">
                        {excerpts.get(document.id) || `更新于 ${fullDate.format(new Date(document.publishedAt))}`}
                      </span>
                    </span>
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
          <section className="library-recent" id="recent-updates" aria-labelledby="recent-heading">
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
