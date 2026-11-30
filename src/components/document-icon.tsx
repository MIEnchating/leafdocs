import { BookOpen, Cloud, Compass, FileText, Gear, Key, Lightbulb, Plug, Rocket } from "./icons";

export const documentIcons = [
  ["file", "文档"], ["book", "指南"], ["rocket", "部署"], ["settings", "设置"],
  ["key", "令牌"], ["idea", "提示"], ["plug", "渠道"], ["compass", "导航"],
  ["cloud", "云朵"],
] as const;

const glyphs = { file: FileText, book: BookOpen, rocket: Rocket, settings: Gear, key: Key, idea: Lightbulb, plug: Plug, compass: Compass, cloud: Cloud };
const legacyIcons: Record<string, keyof typeof glyphs> = {
  "👋": "book",
  "📚": "book",
  "📖": "book",
  "🚀": "rocket",
  "🔌": "plug",
  "🔑": "key",
  "🧭": "compass",
  "⚙️": "settings",
  "⚙": "settings",
  "💡": "idea",
  "☁️": "cloud",
};
export function DocumentIcon({ icon, size = 17, weight = "regular" }: { icon?: string; size?: number; weight?: "regular" | "bold" }) {
  const name = legacyIcons[icon ?? ""] ?? (icon && icon in glyphs ? icon as keyof typeof glyphs : "file");
  const Glyph = glyphs[name] || FileText;
  return <Glyph className="document-icon-glyph" data-icon={name} size={size} weight={weight} />;
}
