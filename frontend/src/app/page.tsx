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
    <div className="min-h-screen bg-canvas text-text-primary selection:bg-signal-orange selection:text-white">
      {/* Top Header */}
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        activeQueueCount={activeQueueCount}
      />

      {/* Main Workspace Cockpit */}
      <main className="w-full pt-20 min-h-screen">
        <div className="max-w-[820px] mx-auto px-4 py-8">
          {activeTab === "downloader" ? (
            <DownloaderView onQueueUpdate={setActiveQueueCount} />
          ) : activeTab === "converter" ? (
            <ConverterView onQueueUpdate={setActiveQueueCount} />
          ) : (
            <QrGeneratorView />
          )}
        </div>
      </main>
    </div>
  );
}
