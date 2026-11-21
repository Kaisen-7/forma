"use client";

import { ThemeToggle } from "./ThemeToggle";

interface TopBarProps {
  activeTab: "downloader" | "converter" | "qr";
  onTabChange: (tab: "downloader" | "converter" | "qr") => void;
  activeQueueCount: number;
}

export function TopBar({
  activeTab,
  onTabChange,
  activeQueueCount,
}: TopBarProps) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-canvas/90 backdrop-blur-md border-b border-border-hairline transition-colors">
      <div className="h-16 max-w-[820px] mx-auto px-4 flex items-center justify-between gap-4">
        {/* Brand Lockup */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-6 h-6 rounded bg-signal-orange flex items-center justify-center text-white font-mono font-bold text-xs tracking-tighter shadow-sm">
            M
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold text-lg uppercase tracking-wider text-text-primary">
              MODUL
            </span>
            <span className="font-mono text-[11px] text-text-secondary tracking-tight">
              v2.4
            </span>
          </div>
        </div>

        {/* Center Segmented Switcher */}
        <div className="flex items-center justify-center">
          <nav className="flex items-center p-1 rounded-lg bg-surface-subtle border border-border-hairline">
            <button
              type="button"
              onClick={() => onTabChange("downloader")}
              className={`px-3.5 py-1 rounded text-sm font-medium transition-all ${
                activeTab === "downloader"
                  ? "bg-surface text-text-primary shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-border-hairline/60"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Downloader
            </button>
            <button
              type="button"
              onClick={() => onTabChange("converter")}
              className={`px-3.5 py-1 rounded text-sm font-medium transition-all ${
                activeTab === "converter"
                  ? "bg-surface text-text-primary shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-border-hairline/60"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Converter
            </button>
            <button
              type="button"
              onClick={() => onTabChange("qr")}
              className={`px-3.5 py-1 rounded text-sm font-medium transition-all ${
                activeTab === "qr"
                  ? "bg-surface text-text-primary shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-border-hairline/60"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Link to QR
            </button>
          </nav>
        </div>

        {/* Right Utility Cluster */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-subtle border border-border-hairline text-text-primary transition-colors ${
              activeQueueCount > 0 ? "border-signal-orange/30" : ""
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                activeQueueCount > 0
                  ? "bg-signal-orange animate-pulse"
                  : "bg-text-secondary/40"
              }`}
            />
            <span className="font-mono text-xs uppercase tracking-wide">
              Queue ({activeQueueCount})
            </span>
          </div>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
