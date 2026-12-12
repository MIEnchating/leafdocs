"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useLayoutEffect, useState } from "react";
import { isDarkTheme, normalizeSiteTheme, publicReadingPath, themeStorageKey, type SiteTheme } from "@/lib/themes";

type Preferences = {
  siteTheme: SiteTheme;
  preferencesReady: boolean;
  setSiteTheme: (theme: SiteTheme) => void;
};
const ThemeContext = createContext<Preferences | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [preference, setSiteTheme] = useState<SiteTheme | null>(null);
  const siteTheme = preference ?? (publicReadingPath.test(pathname) ? "graphite" : "paper");
  const [preferencesReady, setPreferencesReady] = useState(false);
  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem(themeStorageKey);
      if (saved !== null) setSiteTheme(normalizeSiteTheme(saved));
    } catch { /* Storage may be unavailable in restricted contexts. */ }
    setPreferencesReady(true);
  }, []);
  useLayoutEffect(() => {
    if (!preferencesReady) return;
    const root = document.documentElement;
    root.dataset.theme = siteTheme;
    root.dataset.appearance = isDarkTheme(siteTheme) ? "dark" : "light";
    // A route's default must not become a saved choice for the whole site.
    if (!preference) return;
    try {
      localStorage.setItem(themeStorageKey, preference);
    } catch { /* The current page still works without persistence. */ }
  }, [siteTheme, preference, preferencesReady]);
  return <ThemeContext.Provider value={{ siteTheme, preferencesReady, setSiteTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme requires ThemeProvider");
  return context;
}
