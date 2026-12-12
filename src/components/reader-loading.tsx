export function ReaderLoading() {
  return (
    <div className="reader-layout reader-loading" role="region" aria-label="正在打开文档" aria-busy="true">
      <article className="reader-article" aria-hidden="true">
        <div className="reader-loading-header">
          <span className="reader-skeleton reader-skeleton-title" />
        </div>
        <div className="reader-loading-content">
          <span className="reader-skeleton reader-skeleton-line" />
          <span className="reader-skeleton reader-skeleton-line" />
          <span className="reader-skeleton reader-skeleton-line is-short" />
          <span className="reader-skeleton reader-skeleton-section" />
          <span className="reader-skeleton reader-skeleton-line" />
          <span className="reader-skeleton reader-skeleton-line" />
          <span className="reader-skeleton reader-skeleton-line is-medium" />
        </div>
      </article>
    </div>
  );
}
