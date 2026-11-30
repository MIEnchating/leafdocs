import { AppearancePicker } from "@/components/appearance-picker";
import { Check, CheckCheck, ChevronRight, CircleAlert, Clock3, Ellipsis, Eye, FileText, History, LoaderCircle, Menu, Plus, Send, Settings2, Trash2, Undo2 } from "@/components/icons";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import type { DocumentDetail } from "@/lib/types";
import type { SaveStatus } from "./use-document-draft";

type Props = {
  document: DocumentDetail | null;
  status: SaveStatus;
  publishedClean: boolean;
  uploading: boolean;
  action: boolean;
  loading: boolean;
  navigating: boolean;
  loadFailed: boolean;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
  onOpenNavigation: () => void;
  openPreview: () => Promise<void>;
  publish: () => Promise<void>;
  onToggleSettings: () => void;
  openHistory: () => Promise<void>;
  onTransfer: () => void;
  onCreateChild: () => void;
  unpublish: () => Promise<void>;
  removeDocument: () => Promise<void>;
};

const saveLabels: Record<SaveStatus, string> = {
  saved: "所有更改已保存",
  saving: "正在保存…",
  dirty: "等待保存…",
  conflict: "版本冲突",
  error: "保存失败",
};

export function WorkspaceToolbar({
  document, status, publishedClean, uploading, action, loading, navigating,
  loadFailed, moreOpen, setMoreOpen, onOpenNavigation, openPreview, publish,
  onToggleSettings, openHistory, onTransfer, onCreateChild, unpublish, removeDocument,
}: Props) {
  const saveLabel = loading || navigating ? "正在打开文档…" : uploading ? "正在上传文件…" : saveLabels[status];
  const publishLabel = publishedClean ? "已发布" : document?.publishedAt ? "发布更新" : "发布";
  const disabled = !document || action || loading || loadFailed;
  return (
    <header className="admin-toolbar">
      <div className="admin-breadcrumb"><button className="admin-icon-button mobile-only" aria-label="打开文档导航" onClick={onOpenNavigation}><Menu size={20} /></button><span className="breadcrumb-workspace">工作台</span><ChevronRight className="breadcrumb-workspace" size={13} /><span>{document?.title || "文档"}</span></div>
      <div className="admin-toolbar-actions">
        <span className={`admin-save-state is-${status}`} role="status" aria-label={saveLabel} title={saveLabel}>{loading || navigating || uploading || status === "saving" ? <LoaderCircle size={14} className="admin-spin" /> : status === "error" || status === "conflict" ? <CircleAlert size={14} /> : status === "dirty" ? <Clock3 size={14} /> : <CheckCheck size={15} />}<span>{saveLabel}</span></span>
        <button className="admin-button admin-preview-button" aria-label="预览" disabled={disabled || uploading} onClick={() => void openPreview()}><Eye size={15} /><span>预览</span></button>
        <button className="admin-button admin-button-primary" data-published={publishedClean || undefined} aria-label={publishLabel} disabled={disabled || uploading || publishedClean} onClick={() => void publish()}>{action ? <LoaderCircle className="admin-spin" size={14} /> : publishedClean ? <Check size={14} /> : <Send size={14} />}<span>{publishLabel}</span></button>
        <AppearancePicker />
        <DropdownMenu label="文档操作" open={moreOpen} onOpenChange={setMoreOpen}
          trigger={<button className="admin-icon-button" aria-label="更多文档操作" title="更多文档操作" disabled={disabled}><Ellipsis size={20} /></button>}
          items={[
            { id: "settings", label: "页面设置", icon: <Settings2 size={16} />, onSelect: onToggleSettings },
            { id: "history", label: "历史版本", icon: <History size={16} />, onSelect: () => void openHistory() },
            { id: "transfer", label: "导入与导出", icon: <FileText size={16} />, onSelect: onTransfer },
            { id: "create", label: "新建子文档", icon: <Plus size={16} />, onSelect: onCreateChild },
            ...(document?.publishedAt ? [{ id: "unpublish", label: "撤下发布", icon: <Undo2 size={16} />, onSelect: () => void unpublish() }] : []),
            { id: "delete", label: "删除文档", icon: <Trash2 size={16} />, danger: true, onSelect: () => void removeDocument() },
          ]} />
      </div>
    </header>
  );
}
