import Link from "next/link";
import { BookOpen, ChevronRight } from "@/components/icons";
import { CoverArt } from "@/components/cover-art";
import { DocumentIcon } from "@/components/document-icon";
import { getPublishedDocuments } from "@/lib/server/documents";
import { getSiteSettings } from "@/lib/server/site-settings";

const dateFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "long", timeZone: "UTC" });

export default async function HomePage() {
  const [documents, site] = await Promise.all([getPublishedDocuments(), getSiteSettings()]);
  const first = documents[0];
  const titles = new Map(documents.map(doc => [doc.id, doc.title]));

  return (
    <div className="home-page">
      <header className="library-header">
        <div className="library-intro">
          <h1>{site.title}</h1>
          {site.description && <p>{site.description}</p>}
          <Link className="button library-start" href={first ? `/docs/${first.slug}` : "/admin"}>
            <BookOpen size={19} />{first ? "开始阅读" : "创建文档"}
          </Link>
        </div>
        <CoverArt icon={site.icon} />
      </header>
      <section className="library-section" aria-labelledby="guides-heading">
        <div className="section-heading">
          <h2 id="guides-heading">全部文档</h2>
          <span>{documents.length} 篇文档</span>
        </div>
        {documents.length ? (
          <ul className="library-grid">
            {documents.map(doc => {
              const parent = doc.parentId ? titles.get(doc.parentId) : undefined;
              return (
                <li key={doc.id}>
                  <Link href={`/docs/${doc.slug}`} className="library-document">
                    <span className="library-card-top">
                      <span className="library-document-icon"><DocumentIcon icon={doc.icon} size={22} /></span>
                      <ChevronRight size={18} />
                    </span>
                    <h3>{doc.title}</h3>
                    {parent && <span className="library-parent">{parent}</span>}
                    <time dateTime={doc.publishedAt}>{dateFormat.format(new Date(doc.publishedAt))}</time>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="empty-docs">
            <BookOpen size={28} />
            <h3>暂无已发布文档</h3>
            <Link className="text-link" href="/admin">进入工作台</Link>
          </div>
        )}
      </section>
    </div>
  );
}
