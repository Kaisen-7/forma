"use client";

import { useState } from "react";
import { ConverterView } from "@/components/converter/ConverterView";
import { DownloaderView } from "@/components/downloader/DownloaderView";
import { TopBar } from "@/components/layout/TopBar";
import { QrGeneratorView } from "@/components/qr/QrGeneratorView";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"downloader" | "converter" | "qr">("downloader");
  const [activeQueueCount, setActiveQueueCount] = useState<number>(0);

  return (
    <div className="min-h-screen bg-canvas text-text-primary selection:bg-signal-orange selection:text-white flex flex-col justify-between">
      {/* Top Header */}
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        activeQueueCount={activeQueueCount}
      />

      {/* Main Workspace */}
      <main className="w-full pt-20 flex-1">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {activeTab === "downloader" ? (
            <DownloaderView onQueueUpdate={setActiveQueueCount} />
          ) : activeTab === "converter" ? (
            <ConverterView onQueueUpdate={setActiveQueueCount} />
          ) : (
            <QrGeneratorView />
          )}
        </div>
      </main>

      {/* Minimalist Human Footer */}
      <footer className="w-full border-t border-border-hairline py-6 px-4 mt-12 bg-surface/40 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-center sm:text-left text-text-secondary font-mono">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-text-primary">FORMA</span>
            <span>·</span>
            <span>All-in-One Media & File Utility</span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span>FastAPI & Next.js</span>
            <span>·</span>
            <span>Client-Safe & Ephemeral</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
