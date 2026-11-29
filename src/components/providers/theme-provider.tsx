"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type Appearance = "light" | "dark" | "system";

const STORAGE_KEY = "pou-appearance";

type ThemeContextValue = {
  appearance: Appearance;
  setAppearance: (value: Appearance) => void;
  resolved: "light" | "dark";
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(resolved: "light" | "dark") {
  document.documentElement.classList.toggle("dark", resolved === "dark");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearanceState] = useState<Appearance>("light");
  const [resolved, setResolved] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as Appearance | null;
    setAppearanceState(stored ?? "light");
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const next = appearance === "system" ? getSystemTheme() : appearance;
    setResolved(next);
    applyTheme(next);
    localStorage.setItem(STORAGE_KEY, appearance);
  }, [appearance, mounted]);

  useEffect(() => {
    if (!mounted || appearance !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      const next = mq.matches ? "dark" : "light";
      setResolved(next);
      applyTheme(next);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [appearance, mounted]);

  const setAppearance = useCallback((value: Appearance) => {
    setAppearanceState(value);
  }, []);

  const value = useMemo(
    () => ({ appearance, setAppearance, resolved }),
    [appearance, setAppearance, resolved],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}