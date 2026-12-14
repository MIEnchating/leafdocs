"use client";

import { FormattingToolbar, FormattingToolbarController, getDefaultReactSlashMenuItems, getFormattingToolbarItems, SuggestionMenuController, useCreateBlockNote, useEditorState, type FormattingToolbarProps } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import { zh } from "@blocknote/core/locales";
import { FilePanelExtension, filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from "@blocknote/core/extensions";
import "@blocknote/mantine/style.css";
import { useTheme } from "@/components/theme-provider";
import { isDarkTheme } from "@/lib/themes";
import { memo, useCallback, useEffect, useRef } from "react";
import { calloutLabels, calloutTones } from "@/lib/callouts";
import { MAX_ATTACHMENT_MB, MAX_ATTACHMENT_SIZE } from "@/lib/attachments";
import { CalloutIcon } from "../callout-icon";
import { ArrowBendUpRight, ImageSquare, TextB, TextItalic, TextStrikethrough, TextUnderline } from "@phosphor-icons/react/dist/ssr";
import { Code2, Paperclip, Undo2 } from "../icons";
import { editorSchema } from "./editor-schema";

type Props = {
  content: unknown[];
  onChange?: (content: unknown[]) => void;
  onError?: (message: string) => void;
  onUploadChange?: (change: number) => void;
  editable?: boolean;
};

function EditorFormattingToolbar(props: FormattingToolbarProps) {
  const items = getFormattingToolbarItems(props.blockTypeSelectItems).filter(item => item.key !== "filePreviewButton");
  return <FormattingToolbar {...props}>{items}</FormattingToolbar>;
}

const formats = [
  ["bold", "加粗", TextB],
  ["italic", "斜体", TextItalic],
  ["underline", "下划线", TextUnderline],
  ["strike", "删除线", TextStrikethrough],
  ["code", "行内代码", Code2],
] as const;

function BlockEditor({ content, onChange, onError, onUploadChange, editable = true }: Props) {
  const { siteTheme } = useTheme();
  const viewRef = useRef<HTMLDivElement>(null);
  const editor = useCreateBlockNote({
    schema: editorSchema,
    dictionary: zh,
    initialContent: content.length ? (content as typeof editorSchema.PartialBlock[]) : undefined,
    uploadFile: async (file: File, blockId?: string): Promise<string | { props: { url: string; name: string } }> => {
      const isImage = blockId ? editor.getBlock(blockId)?.type === "image" : file.type.startsWith("image/");
      const label = isImage ? "图片" : "附件";
      onUploadChange?.(1);
      try {
        if (!isImage && (!file.size || file.size > MAX_ATTACHMENT_SIZE)) throw new Error(`附件大小需在 ${MAX_ATTACHMENT_MB} MB 以内。`);
        const body = new FormData();
        body.append("file", file);
        const response = await fetch(isImage ? "/api/uploads" : "/api/attachments", { method: "POST", body });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.url) throw new Error(result?.error || `${label}上传失败，请重试。`);
        return isImage ? result.url : { props: { url: result.url, name: result.name } };
      } catch (error) {
        const message = error instanceof Error ? error.message : `${label}上传失败。`;
        onError?.(message);
        throw error;
      } finally {
        onUploadChange?.(-1);
      }
    },
  });

  const handleChange = useCallback(() => { if (editable) onChange?.(editor.document); }, [editable, onChange, editor]);
  useEffect(() => {
    const root = viewRef.current;
    if (!root) return;
    const markFailedImage = (image: HTMLImageElement) => {
      image.closest<HTMLElement>("[data-content-type=\"image\"]")?.setAttribute("data-image-error", "true");
    };
    const images = [...root.querySelectorAll<HTMLImageElement>("img")];
    images.forEach(image => {
      if (image.complete && image.naturalWidth === 0) markFailedImage(image);
    });
    const handleError = (event: Event) => {
      if (event.target instanceof HTMLImageElement) markFailedImage(event.target);
    };
    root.addEventListener("error", handleError, true);
    return () => root.removeEventListener("error", handleError, true);
  }, [content, editor]);
  const styles = useEditorState({ editor, selector: () => editor.getActiveStyles() });

  function addFile(type: "file" | "image") {
    const { block } = editor.getTextCursorPosition();
    const [attachment] = editor.insertBlocks([{ type }], block, "after");
    editor.getExtension(FilePanelExtension)?.showMenu(attachment.id);
  }

  return <div ref={viewRef} className="admin-block-editor-view">
    <div className="editor-tools" role="group" aria-label="正文工具" onMouseDown={event => event.preventDefault()}>
      <button type="button" disabled={!editable} aria-label="撤销正文修改" title="撤销" onClick={() => { editor.undo(); editor.focus(); }}><Undo2 size={17} weight="regular" /></button>
      <button type="button" disabled={!editable} aria-label="重做正文修改" title="重做" onClick={() => { editor.redo(); editor.focus(); }}><ArrowBendUpRight size={17} /></button>
      <span />
      {formats.map(([style, label, Icon]) => (
        <button key={style} type="button" disabled={!editable} aria-label={label} title={label} aria-pressed={!!styles[style]}
          onClick={() => { editor.focus(); editor.toggleStyles({ [style]: true }); }}>
          <Icon size={17} weight="regular" />
        </button>
      ))}
      <span />
      <button type="button" disabled={!editable} aria-label="插入图片" title="插入图片" onClick={() => addFile("image")}><ImageSquare size={18} /></button>
      <button type="button" disabled={!editable} aria-label="上传附件" title={`上传附件，单个文件最多 ${MAX_ATTACHMENT_MB} MB`} onClick={() => addFile("file")}><Paperclip size={17} /><span>上传附件</span></button>
    </div>
    <BlockNoteView editor={editor} theme={isDarkTheme(siteTheme) ? "dark" : "light"} editable={editable} onChange={handleChange} formattingToolbar={false} slashMenu={false}>
      <FormattingToolbarController formattingToolbar={EditorFormattingToolbar} />
      <SuggestionMenuController triggerCharacter="/" getItems={async query => filterSuggestionItems([
        ...getDefaultReactSlashMenuItems(editor),
        ...calloutTones.map(tone => ({
          title: `提示块 · ${calloutLabels[tone]}`,
          aliases: ["callout", tone, calloutLabels[tone]],
          group: "提示块",
          icon: <CalloutIcon tone={tone} size={18} />,
          onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: "callout", props: { tone } }),
        })),
      ], query)} />
    </BlockNoteView>
  </div>;
}

export default memo(BlockEditor);
