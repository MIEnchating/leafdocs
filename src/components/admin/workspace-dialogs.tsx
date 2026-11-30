import dynamic from "next/dynamic";
import { DocumentHeading } from "@/components/document-heading";
import { Eye, History, LoaderCircle, Undo2, X } from "@/components/icons";
import { LoadingPlaceholder } from "@/components/loading-placeholder";
import { SurfaceDialog } from "@/components/surface-dialog";
import type { DocumentDetail, RevisionSummary } from "@/lib/types";
import { friendlyDate } from "./document-date";

const DocumentContent = dynamic(
  () => import("@/components/document-content").then(module => module.DocumentContent),
  { loading: () => <LoadingPlaceholder compact label="正在准备预览…" /> },
);

export function DraftPreviewDialog({ preview, onClose }: {
  preview: DocumentDetail | null;
  onClose: () => void;
}) {
  return (
    <SurfaceDialog open={preview !== null} onClose={onClose} label="草稿预览" className="preview-dialog">
      {preview && <section className="admin-preview-modal">
        <header>
          <div><Eye size={17} /><strong>草稿预览</strong><span>仅你可见</span></div>
          <button className="admin-icon-button" aria-label="关闭预览" onClick={onClose} autoFocus><X size={21} /></button>
        </header>
        <div className="preview-scroll">
          <article className="preview-article">
            <DocumentHeading title={preview.title} icon={preview.icon}>
              <time dateTime={preview.updatedAt}>更新于 {friendlyDate(preview.updatedAt)}</time>
            </DocumentHeading>
            <DocumentContent content={preview.content} />
          </article>
        </div>
      </section>}
    </SurfaceDialog>
  );
}

export function DocumentHistoryDialog({ open, loading, revisions, action, onClose, restore }: {
  open: boolean;
  loading: boolean;
  revisions: RevisionSummary[];
  action: boolean;
  onClose: () => void;
  restore: (revision: RevisionSummary) => Promise<void>;
}) {
  return (
    <SurfaceDialog open={open} onClose={onClose} label="历史版本" className="history-dialog">
      <section className="admin-history-panel">
        <header>
          <div><History size={19} /><h2>历史版本</h2></div>
          <button className="admin-icon-button" aria-label="关闭历史版本" onClick={onClose} autoFocus><X size={20} /></button>
        </header>
        <p>恢复历史内容到草稿，确认后再发布。</p>
        {loading ? (
          <div className="editor-loading"><LoaderCircle className="admin-spin" size={18} /> 加载中…</div>
        ) : revisions.length ? (
          <ol className="admin-revisions">
            {revisions.map(revision => <li key={revision.id}>
              <span className="revision-dot" />
              <div>
                <strong>{revision.title}</strong>
                <time dateTime={revision.createdAt}>{friendlyDate(revision.createdAt)}</time>
                <small>版本 {revision.version}</small>
              </div>
              <button className="admin-button" onClick={() => void restore(revision)} disabled={action}><Undo2 size={13} /> 恢复</button>
            </li>)}
          </ol>
        ) : (
          <div className="history-empty"><History size={28} /><p>暂无历史版本</p></div>
        )}
      </section>
    </SurfaceDialog>
  );
}
