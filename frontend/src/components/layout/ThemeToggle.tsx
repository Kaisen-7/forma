"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const hasDarkClass = document.documentElement.classList.contains("dark");
    setIsDark(hasDarkClass);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("modul_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("modul_theme", "light");
    }
  };

  if (!mounted) {
    return (
      <div className="w-11 h-11 rounded bg-surface-subtle border border-border-hairline" />
    );
  }

  return (
    <button
      onClick={toggleTheme}
      type="button"
      title={isDark ? "Switch to Light Mode" : "Switch to Matte Dark Mode"}
      className="w-11 h-11 rounded bg-surface-subtle border border-border-hairline flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface transition-all active:translate-y-[1px]"
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-signal-orange" />
      ) : (
        <Moon className="w-4 h-4 text-text-secondary" />
      )}
    </button>
  );
}
