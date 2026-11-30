export const calloutTones = ["note", "tip", "important", "warning", "caution"] as const;
export type CalloutTone = typeof calloutTones[number];

export const calloutLabels: Record<CalloutTone, string> = {
  note: "说明",
  tip: "提示",
  important: "重要",
  warning: "注意",
  caution: "警告",
};

export function isCalloutTone(value: unknown): value is CalloutTone {
  return calloutTones.some(tone => tone === value);
}
