import type { CSSProperties, ReactNode } from "react";
import { calloutLabels, isCalloutTone } from "@/lib/callouts";
import { parseAttachmentUrl } from "@/lib/attachments";
import { textFromInline } from "@/lib/document-outline";
import { CalloutIcon } from "./callout-icon";
import { CodeBlock } from "./code-block";
import { DocumentImage } from "./document-image";
import { ChevronDown, Download, FileText } from "./icons";

type Inline = { type?: string; text?: string; href?: string; content?: Inline[]; styles?: Record<string, unknown> };
type Table = { headerRows?: number; headerCols?: number; rows?: { cells: unknown[] }[] };
type Block = { id?: string; type?: string; props?: Record<string, unknown>; content?: Inline[] | string | Table; children?: Block[] };

const inlineColors = new Set(["gray", "brown", "red", "orange", "yellow", "green", "blue", "purple", "pink"]);

function safeUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || /[\\\x00-\x1f]/.test(value)) return;
  if (/^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(value)) return value;
}

function color(value: unknown) {
  return typeof value === "string" && inlineColors.has(value) ? `var(--document-${value})` : undefined;
}

function formattedStyle(props: Record<string, unknown>): CSSProperties | undefined {
  const textColor = color(props.textColor);
  const background = color(props.backgroundColor);
  const alignment = props.textAlignment;
  const textAlign = alignment === "center" || alignment === "right" || alignment === "justify" ? alignment : undefined;
  if (textColor || background || textAlign) return {
    color: textColor,
    backgroundColor: background ? `color-mix(in srgb, ${background} 16%, transparent)` : undefined,
    textAlign,
  };
}

function InlineContent({ content }: { content: unknown }) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return null;
  return content.map((part: Inline, index) => {
    if (part.type === "link") return <a href={safeUrl(part.href)} key={index} rel="noreferrer"><InlineContent content={part.content} /></a>;
    const styles = part.styles;
    let node: ReactNode = typeof part.text === "string" ? part.text : "";
    if (styles?.code) node = <code>{node}</code>;
    if (styles?.bold) node = <strong>{node}</strong>;
    if (styles?.italic) node = <em>{node}</em>;
    if (styles?.underline) node = <u>{node}</u>;
    if (styles?.strike) node = <s>{node}</s>;
    return <span key={index} style={styles && formattedStyle(styles)}>{node}</span>;
  });
}

function DocumentTable({ table }: { table?: Table }) {
  const rows = table?.rows ?? [];
  const headerRows = Math.max(0, Math.min(rows.length, table?.headerRows ?? 0));
  function row(item: { cells: unknown[] }, index: number) {
    return <tr key={index}>{item.cells.map((value, column) => {
      const cell = Array.isArray(value) ? { content: value } : value as { content?: unknown; props?: { colspan?: number; rowspan?: number } } | null;
      const header = index < headerRows || column < (table?.headerCols ?? 0);
      const Cell = header ? "th" : "td";
      return <Cell key={column} colSpan={cell?.props?.colspan} rowSpan={cell?.props?.rowspan} scope={header ? index < headerRows ? "col" : "row" : undefined}><InlineContent content={cell?.content} /></Cell>;
    })}</tr>;
  }
  return <div className="table-scroll" role="region" aria-label="表格，可横向滚动" tabIndex={0}>
    <table>{headerRows > 0 && <thead>{rows.slice(0, headerRows).map(row)}</thead>}
      <tbody>{rows.slice(headerRows).map((item, index) => row(item, index + headerRows))}</tbody>
    </table>
  </div>;
}

function Blocks({ blocks, path = "block" }: { blocks: Block[]; path?: string }) {
  const nodes: ReactNode[] = [];
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index];
    const key = `${path}-${index}`;
    const id = block.id || key;
    const props = block.props || {};
    const body = <InlineContent content={block.content} />;
    const children = block.children?.length ? <Blocks blocks={block.children} path={key} /> : null;
    if (block.type === "bulletListItem" || block.type === "numberedListItem") {
      const items: ReactNode[] = [];
      const type = block.type;
      let next = index;
      for (; next < blocks.length && blocks[next].type === type; next++) {
        const item = blocks[next];
        const start = Number(item.props?.start);
        items.push(<li key={item.id || next} value={type === "numberedListItem" && start > 1 ? start : undefined}><InlineContent content={item.content} />{item.children?.length ? <Blocks blocks={item.children} path={`${path}-${next}`} /> : null}</li>);
      }
      nodes.push(type === "numberedListItem" ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>);
      index = next - 1;
      continue;
    }
    let node: ReactNode;
    let includeChildren = true;
    switch (block.type) {
      case "heading": {
        const level = Math.max(2, Math.min(6, Number(props.level || 1) + 1));
        const Heading = `h${level}` as "h2" | "h3" | "h4" | "h5" | "h6";
        node = <div className="document-section-heading">
          <Heading id={id} tabIndex={-1}>{body}</Heading>
          {!!textFromInline(block.content).trim() && <a className="heading-anchor" href={`#${encodeURIComponent(id)}`} aria-label={`定位到 ${textFromInline(block.content).trim()}`}>#</a>}
        </div>;
        break;
      }
      case "codeBlock":
        node = <CodeBlock code={textFromInline(block.content)} language={String(props.language || "code")} />;
        break;
      case "quote":
        node = <blockquote>{body}{children}</blockquote>;
        includeChildren = false;
        break;
      case "callout": {
        const tone = isCalloutTone(props.tone) ? props.tone : "note";
        node = <aside className="document-callout" data-tone={tone} aria-label={calloutLabels[tone]}>
          <span className="callout-mark"><CalloutIcon tone={tone} /></span>
          <div className="callout-content">{body}{children}</div>
        </aside>;
        includeChildren = false;
        break;
      }
      case "checkListItem":
        node = <div className="read-check"><input type="checkbox" checked={Boolean(props.checked)} disabled aria-label={textFromInline(block.content)} /><span>{body}</span></div>;
        break;
      case "toggleListItem":
        node = <details className="document-toggle"><summary><ChevronDown size={16} />{body}</summary><div>{children}</div></details>;
        includeChildren = false;
        break;
      case "image": {
        const url = safeUrl(props.url);
        node = url ? <figure style={{ maxWidth: typeof props.previewWidth === "number" && props.previewWidth > 0 ? props.previewWidth : undefined }}>
          <DocumentImage key={url} url={url} alt={String(props.caption || props.name || "文档图片")} />
          {props.caption ? <figcaption>{String(props.caption)}</figcaption> : null}
        </figure> : null;
        break;
      }
      case "table":
        node = <DocumentTable table={typeof block.content === "object" && !Array.isArray(block.content) ? block.content : undefined} />;
        break;
      case "divider":
        node = <hr />;
        break;
      case "file": case "video": case "audio": {
        const href = safeUrl(props.url);
        const attachment = parseAttachmentUrl(href);
        const name = String(props.name || attachment?.name || "查看附件");
        node = href ? <div className="document-file">
          <a href={href} download={attachment?.name} aria-label={attachment ? `下载 ${name}` : undefined}>
            <FileText size={19} /><span>{name}</span>
            {attachment && <span className="document-file-download"><Download size={16} />下载</span>}
          </a>
          {props.caption ? <small>{String(props.caption)}</small> : null}
        </div> : null;
        break;
      }
      default:
        node = <p>{body}</p>;
    }
    nodes.push(<div className="document-block" key={id} style={formattedStyle(props)}>{node}{includeChildren && children}</div>);
  }
  return nodes;
}

export function DocumentContent({ content }: { content: unknown[] }) {
  return <div className="document-content"><Blocks blocks={content as Block[]} /></div>;
}
