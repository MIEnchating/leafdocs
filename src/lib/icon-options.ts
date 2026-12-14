export const documentIcons = [
  ["file", "文档"], ["book", "指南"], ["rocket", "部署"], ["settings", "设置"],
  ["key", "令牌"], ["idea", "提示"], ["plug", "渠道"], ["compass", "导航"],
  ["cloud", "云朵"],
] as const;

const legacyIcons: Record<string, typeof documentIcons[number][0]> = {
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

// Keep bare icon names compatible with saved documents and older archives.
// The optional suffix travels with the icon in drafts, revisions and snapshots.
export const iconColors = [
  ["", "默认", ""],
  ["blue", "蓝色", "light-dark(#285ace, #91b6ff)"],
  ["violet", "紫色", "light-dark(#7644c4, #c4a4ff)"],
  ["pink", "粉色", "light-dark(#bd3779, #f7a4d3)"],
  ["red", "红色", "light-dark(#c13940, #ff9292)"],
  ["orange", "橙色", "light-dark(#b75611, #ffae72)"],
  ["green", "绿色", "light-dark(#198251, #70d6a2)"],
  ["teal", "青色", "light-dark(#007e88, #66d7dc)"],
] as const;

export function parseIcon(value = "") {
  const [key, tint] = value.split(":");
  const name = documentIcons.find(([id]) => id === key)?.[0] ??
    (Object.hasOwn(legacyIcons, key) ? legacyIcons[key] : "file");
  const [color, , ink] = iconColors.find(([id]) => id === tint) ?? iconColors[0];
  return { name, color, ink };
}

export function formatIcon(name: string, color: string) {
  return color ? `${name}:${color}` : name;
}

export function iconSurface(value: string) {
  const { ink } = parseIcon(value);
  return ink ? { backgroundColor: `color-mix(in srgb, ${ink} 13%, var(--paper))` } : undefined;
}
