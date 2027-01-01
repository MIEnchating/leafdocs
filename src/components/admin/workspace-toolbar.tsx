import { CornersIn, CornersOut } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { AppearancePicker } from "@/components/appearance-picker";
import { Check, CheckCheck, ChevronRight, CircleAlert, Clock3, Ellipsis, Eye, LoaderCircle, Menu, PanelLeftClose, Plus, Send, Trash2, Undo2 } from "@/components/icons";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import type { DocumentDetail, DocumentSummary } from "@/lib/types";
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
  focusMode: boolean;
  onToggleFocus: () => void;
  sidebarHidden: boolean;
  onToggleSidebar: () => void;
  onOpenNavigation: () => void;
  openPreview: () => Promise<void>;
  publish: () => Promise<void>;
  parent?: DocumentSummary;
  navigate: (path: string) => void;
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
  loadFailed, moreOpen, setMoreOpen, sidebarHidden, onToggleSidebar, onOpenNavigation, openPreview, publish,
  focusMode, onToggleFocus, parent, navigate, onCreateChild, unpublish, removeDocument,
}: Props) {
  const saveLabel = loadFailed ? "打开失败" : loading || navigating ? "正在打开文档…" : uploading ? "正在上传文件…" : saveLabels[status];
  const publishLabel = publishedClean ? "已发布" : document?.publishedAt ? "发布更新" : "发布";
  const disabled = !document || action || loading || loadFailed;
  const sidebarLabel = sidebarHidden ? "展开侧边栏" : "收起侧边栏";
  return (
    <header className="admin-toolbar">
      <div className="admin-breadcrumb">
        <button className="admin-icon-button focus-mode" onClick={onToggleFocus} aria-pressed={focusMode}
          title={focusMode ? "退出专注写作 (Esc)" : "专注写作"} aria-label={focusMode ? "退出专注写作" : "专注写作"}>
          {focusMode ? <CornersIn size={16} /> : <CornersOut size={16} />}
        </button>
        {focusMode ? <span>专注写作</span> : <>
        <button className="admin-icon-button desktop-toggle" aria-expanded={!sidebarHidden} aria-label={sidebarLabel} title={sidebarLabel} onClick={onToggleSidebar}><PanelLeftClose size={16} /></button>
        <button className="admin-icon-button mobile-only" aria-label="打开文档导航" onClick={onOpenNavigation}><Menu size={16} /></button>
        <span className="breadcrumb-workspace">工作台</span><ChevronRight className="breadcrumb-workspace" size={13} />
        {parent && <><button className="breadcrumb-parent" title={`返回上级文档 · ${parent.title}`} disabled={action} onClick={() => navigate(`/admin/${parent.id}`)}>{parent.title}</button><ChevronRight className="breadcrumb-parent-divider" size={13} /></>}
        <span className="breadcrumb-current" aria-current="page" title={document?.title}>
          {document ? document.title || "无标题文档" : "文档目录"}
        </span>
        </>}
      </div>
      <div className="admin-toolbar-actions">
        <span className={`admin-save-state is-${loadFailed ? "error" : status}`} role="status" aria-label={saveLabel} title={saveLabel}>{loading || navigating || uploading || status === "saving" ? <LoaderCircle size={16} className="admin-spin" /> : loadFailed || status === "error" || status === "conflict" ? <CircleAlert size={16} /> : status === "dirty" ? <Clock3 size={16} /> : <CheckCheck size={16} />}<span>{saveLabel}</span></span>
        <Button variant="ghost" size="sm" className="admin-preview-button" aria-label="预览" disabled={disabled || navigating || uploading} onClick={() => void openPreview()}><Eye size={16} /><span>预览</span></Button>
        <Button size="sm" className="admin-publish-button shadow-xs" data-published={publishedClean || undefined} aria-label={publishLabel} disabled={disabled || navigating || uploading || publishedClean} onClick={() => void publish()}>{action ? <LoaderCircle className="admin-spin" size={16} /> : publishedClean ? <Check size={16} /> : <Send size={16} />}<span>{publishLabel}</span></Button>
        <AppearancePicker />
        <DropdownMenu label="文档操作" open={moreOpen} onOpenChange={setMoreOpen}
          trigger={<button className="admin-icon-button" aria-label="更多文档操作" title="更多文档操作" disabled={disabled}><Ellipsis size={16} /></button>}
          items={[
            { id: "create", label: "新建子文档", icon: <Plus size={16} />, onSelect: onCreateChild },
            ...(document?.publishedAt ? [{ id: "unpublish", label: "撤下发布", icon: <Undo2 size={16} />, onSelect: () => void unpublish() }] : []),
            { id: "delete", label: "删除文档", icon: <Trash2 size={16} />, danger: true, onSelect: () => void removeDocument() },
          ]} />
      </div>
    </header>
  );
}
