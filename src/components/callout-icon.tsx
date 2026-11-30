import { CircleAlert, FileText, Lightbulb, Sparkles, WarningTriangle } from "./icons";
import type { CalloutTone } from "@/lib/callouts";

const icons = { note: FileText, tip: Lightbulb, important: Sparkles, warning: WarningTriangle, caution: CircleAlert };

export function CalloutIcon({ tone, size = 19 }: { tone: CalloutTone; size?: number }) {
  const Glyph = icons[tone];
  return <Glyph size={size} weight="bold" />;
}
