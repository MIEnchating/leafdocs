"use client";

import { createContext, useContext, useLayoutEffect, useState } from "react";
import { isDarkTheme, normalizeSiteTheme, themeStorageKey, type SiteTheme } from "@/lib/themes";

type Preferences = {
  siteTheme: SiteTheme;
  preferencesReady: boolean;
  setSiteTheme: (theme: SiteTheme) => void;
};
const ThemeContext = createContext<Preferences | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [siteTheme, setSiteTheme] = useState<SiteTheme>("paper");
  const [preferencesReady, setPreferencesReady] = useState(false);
  useLayoutEffect(() => {
    try {
      setSiteTheme(normalizeSiteTheme(localStorage.getItem(themeStorageKey)));
    } catch { /* Storage may be unavailable in restricted contexts. */ }
    setPreferencesReady(true);
  }, []);
  useLayoutEffect(() => {
    if (!preferencesReady) return;
    const root = document.documentElement;
    root.dataset.theme = siteTheme;
    root.dataset.appearance = isDarkTheme(siteTheme) ? "dark" : "light";
    try {
      localStorage.setItem(themeStorageKey, siteTheme);
    } catch { /* The current page still works without persistence. */ }
  }, [siteTheme, preferencesReady]);
  return <ThemeContext.Provider value={{ siteTheme, preferencesReady, setSiteTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme requires ThemeProvider");
  return context;
}
