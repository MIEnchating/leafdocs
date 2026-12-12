export const siteThemes = [
  ["paper", "浅色"],
  ["graphite", "深色"],
] as const;
export type SiteTheme = typeof siteThemes[number][0];
export const isDarkTheme = (theme: SiteTheme) => theme === "graphite";
export const themeStorageKey = "new-api-site-theme-v2";
const storedDarkThemes = ["graphite", "midnight", "pine"];
export const publicReadingPath = /^\/(?:$|docs\/)/;

export function normalizeSiteTheme(value: string | null): SiteTheme {
  return value && storedDarkThemes.includes(value) ? "graphite" : "paper";
}

// Apply saved colors before the first paint, including direct login/admin visits.
export const themeBootstrap = `(()=>{
  let saved=null;
  try{saved=localStorage.getItem(${JSON.stringify(themeStorageKey)});}catch{}
  const dark=saved===null?${publicReadingPath}.test(location.pathname):${JSON.stringify(storedDarkThemes)}.includes(saved);
  const root=document.documentElement;
  root.dataset.theme=dark?'graphite':'paper';
  root.dataset.appearance=dark?'dark':'light';
})();`;
