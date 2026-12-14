import { parseIcon } from "@/lib/icon-options";
import { BookOpen, Cloud, Compass, FileText, Gear, Key, Lightbulb, Plug, Rocket } from "./icons";

const glyphs = { file: FileText, book: BookOpen, rocket: Rocket, settings: Gear, key: Key, idea: Lightbulb, plug: Plug, compass: Compass, cloud: Cloud };
export function DocumentIcon({ icon, size = 17, weight = "regular" }: { icon?: string; size?: number; weight?: "regular" | "bold" | "duotone" }) {
  const { name, color, ink } = parseIcon(icon);
  const Glyph = glyphs[name];
  return <Glyph className="document-icon-glyph" data-icon={name} data-color={color || undefined}
    style={ink ? { color: ink } : undefined} size={size} weight={weight} />;
}
