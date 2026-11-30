export type DocumentHeading = { id: string; title: string; level: number; depth: number };

export function textFromInline(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map(item => typeof item?.text === "string" ? item.text : textFromInline(item?.content)).join("");
}

export function documentOutline(content: unknown[]): DocumentHeading[] {
  type Block = { id?: string; type?: string; props?: { level?: number }; content?: unknown; children?: Block[] };
  const headings: DocumentHeading[] = [];
  const levels: number[] = [];

  function visit(blocks: Block[], path: string) {
    blocks.forEach((block, index) => {
      const key = `${path}-${index}`;
      if (block.type === "heading") {
        const title = textFromInline(block.content).trim();
        if (title) {
          const level = Number(block.props?.level || 1);
          while (levels.length && levels[levels.length - 1] >= level) levels.pop();
          headings.push({ id: block.id || key, title, level, depth: levels.length });
          levels.push(level);
        }
      }
      if (block.children?.length) visit(block.children, key);
    });
  }

  visit(content as Block[], "block");
  return headings;
}
