"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, FileText, Rows, Settings2, SquaresFour } from "@/components/icons";
import { DocumentIcon } from "./document-icon";
import { Button } from "./ui/button";

export type LibraryEntry = {
  id: string;
  title: string;
  slug: string;
  icon: string;
  publishedAt: string;
  excerpt: string;
  categoryId: string;
};

type Category = { id: string; title: string; count: number };

const dateFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeZone: "Asia/Shanghai" });

export function LibraryBrowser({ entries, categories, sections }: {
  entries: LibraryEntry[];
  categories: Category[];
  sections: { id: string; title: string }[];
}) {
  const recent = useSearchParams().get("sort") === "recent";
  const [category, setCategory] = useState("all");
  const [showCategories, setShowCategories] = useState(false);
  const [view, setView] = useState<"grid" | "list">("list");

  const visibleEntries = useMemo(() => {
    const filtered = entries.filter(entry => category === "all" || entry.categoryId === category);
    return recent
      ? filtered.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      : filtered;
  }, [category, entries, recent]);

  const featured = !recent && view === "list" && category === "all" && entries.length > 1;
  const selectedCategory = categories.find(item => item.id === category);

  return (
    <section data-recent={recent} className="library-section" id="recent-updates" aria-label="浏览文档">
      <div className="library-section-heading">
        <h2 className="library-label">{recent ? "最近更新" : selectedCategory?.title ?? "全部文档"}</h2>
        <span className="library-total tabular-nums" aria-live="polite">
          {visibleEntries.length === entries.length ? `共 ${entries.length} 篇` : `显示 ${visibleEntries.length} / ${entries.length} 篇`}
        </span>
        {entries.length > 0 && (
          <div className="library-tools">
            {categories.length > 1 && <Button variant="ghost" size="sm" className="category-toggle" aria-label="分类" aria-controls="library-categories"
              aria-expanded={showCategories} onClick={() => setShowCategories(value => !value)}>
              <Settings2 weight="regular" /><span>分类</span>{category !== "all" && <span className="size-1.5 rounded-full bg-primary" />}
            </Button>}
            <div className="library-view-switch" role="group" aria-label="展示方式">
              <button type="button" aria-label="卡片视图" title="卡片视图" aria-pressed={view === "grid"} onClick={() => setView("grid")}><SquaresFour size={17} /></button>
              <button type="button" aria-label="列表视图" title="列表视图" aria-pressed={view === "list"} onClick={() => setView("list")}><Rows size={17} /></button>
            </div>
          </div>
        )}
      </div>
      {categories.length > 1 && <nav id="library-categories" hidden={!showCategories} className="library-categories" aria-label="文档分类">
        <button type="button" className="category-chip" aria-pressed={category === "all"} onClick={() => setCategory("all")}>全部</button>
        {categories.map(item => (
          <button type="button" key={item.id} className="category-chip" aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>
            <span className="category-name" title={item.title}>{item.title}</span><span>{item.count}</span>
          </button>
        ))}
      </nav>}
      {entries.length ? (
        <ul className="library-list" data-featured={featured} data-view={view} aria-label="文档列表">
          {visibleEntries.map((entry, index) => (
            <li key={entry.id}>
              <Link href={`/docs/${entry.slug}`} className="library-document" aria-label={entry.title} title={entry.title}>
                <span aria-hidden="true" className="library-document-symbol"><DocumentIcon icon={entry.icon} size={20} /></span>
                <div className="library-document-copy min-w-0">
                  <h3>{entry.title}</h3>
                  {entry.excerpt && <p>{entry.excerpt}</p>}
                </div>
                {recent || view === "grid" ? <time dateTime={entry.publishedAt}>{dateFormat.format(new Date(entry.publishedAt))}</time>
                  : <ArrowRight size={17} className="library-arrow" weight="regular" />}
              </Link>
              {featured && index === 0 && sections.length > 0 && (
                <nav aria-label="首篇章节" className="guide-sections">
                  {sections.map(({ id, title }) => (
                    <Link key={id} href={`/docs/${entry.slug}#${encodeURIComponent(id)}`}><span>{title}</span><ArrowRight size={14} /></Link>
                  ))}
                </nav>
              )}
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
  );
}
