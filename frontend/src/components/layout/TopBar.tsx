"use client";

import { Download, FileCode, QrCode } from "lucide-react";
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
    <header className="fixed top-0 left-0 right-0 z-50 bg-canvas/80 backdrop-blur-md border-b border-border-hairline transition-colors">
      <div className="h-16 max-w-4xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Lockup */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-6 h-6 rounded bg-signal-orange flex items-center justify-center text-white font-mono font-bold text-xs tracking-tighter shadow-xs">
            M
          </div>
          <span className="font-semibold text-base sm:text-lg tracking-tight text-text-primary">
            MODUL
          </span>
        </div>

        {/* Center Navigation Switcher */}
        <nav className="flex items-center p-1 rounded-xl bg-surface-subtle border border-border-hairline">
          <button
            type="button"
            onClick={() => onTabChange("downloader")}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center gap-1.5 ${
              activeTab === "downloader"
                ? "bg-surface text-text-primary shadow-xs border border-border-hairline/80 font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Download className="w-3.5 h-3.5 shrink-0 hidden xs:inline" />
            <span>Downloader</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange("converter")}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center gap-1.5 ${
              activeTab === "converter"
                ? "bg-surface text-text-primary shadow-xs border border-border-hairline/80 font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <FileCode className="w-3.5 h-3.5 shrink-0 hidden xs:inline" />
            <span>Converter</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange("qr")}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center gap-1.5 ${
              activeTab === "qr"
                ? "bg-surface text-text-primary shadow-xs border border-border-hairline/80 font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <QrCode className="w-3.5 h-3.5 shrink-0 hidden xs:inline" />
            <span>QR Code</span>
          </button>
        </nav>

        {/* Right Cluster */}
        <div className="flex items-center gap-2 shrink-0">
          {activeQueueCount > 0 && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-surface-subtle border border-signal-orange/40 text-text-primary text-xs font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-signal-orange" />
              <span className="hidden sm:inline">Queue</span>
              <span>({activeQueueCount})</span>
            </div>
          )}

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
