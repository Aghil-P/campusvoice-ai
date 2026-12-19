import { createContext, useContext, useEffect, useState } from "react";

export const THEME_STORAGE_KEY = "cv-theme";

const ThemeContext = createContext({ theme: "dark", resolvedTheme: "dark", setTheme: () => {} });

function systemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Light / dark / system theme, persisted in localStorage and applied as a class on <html>. */
export function ThemeProvider({ children, defaultTheme = "dark", storageKey = THEME_STORAGE_KEY }) {
  const [theme, setThemeState] = useState(() => localStorage.getItem(storageKey) || defaultTheme);
  const [resolvedTheme, setResolvedTheme] = useState(() => (theme === "system" ? systemTheme() : theme));

  useEffect(() => {
    const apply = () => {
      const next = theme === "system" ? systemTheme() : theme;
      const root = document.documentElement;
      root.classList.remove("light", "dark");
      root.classList.add(next);
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#07081a" : "#f4f5fc");
      setResolvedTheme(next);
    };
    apply();
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);

  const setTheme = (next) => {
    localStorage.setItem(storageKey, next);
    setThemeState(next);
  };

  return <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
