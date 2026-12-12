"use client";

import { ChevronDown, RefreshCw, Trash2 } from "lucide-react";
import { formatBytes } from "@/lib/formats";
import { ConversionQueueItem } from "@/types";
import { QueueRowItem } from "./QueueRowItem";

interface ConversionQueueListProps {
  queue: ConversionQueueItem[];
  onTargetFormatChange: (id: string, target: string) => void;
  onRemoveItem: (id: string) => void;
  onDownloadItem: (id: string) => void;
  onClearAll: () => void;
  onConvertAll: () => void;
  onSetGlobalTarget: (target: string) => void;
  isConvertingAll: boolean;
}

export function ConversionQueueList({
  queue,
  onTargetFormatChange,
  onRemoveItem,
  onDownloadItem,
  onClearAll,
  onConvertAll,
  onSetGlobalTarget,
  isConvertingAll,
}: ConversionQueueListProps) {
  if (queue.length === 0) {
    return null;
  }

  const totalBytes = queue.reduce((acc, curr) => acc + curr.sizeBytes, 0);
  const pendingCount = queue.filter((i) => i.status === "pending").length;

  return (
    <section className="w-full flex flex-col rounded-2xl bg-surface border border-border-hairline shadow-xs overflow-hidden mb-6">
      {/* Queue Header */}
      <div className="bg-surface-subtle px-4 py-3 flex items-center justify-between text-xs text-text-secondary border-b border-border-hairline">
        <div className="flex items-center gap-2">
          <span className="text-text-primary font-semibold">
            Files in Queue ({queue.length})
          </span>
          <span>·</span>
          <span className="font-mono text-[11px]">{formatBytes(totalBytes)}</span>
        </div>
        <div className="hidden sm:flex items-center gap-8 font-mono text-[11px]">
          <span className="w-28 text-center">Output Format</span>
          <span className="w-36 text-right">Action</span>
        </div>
      </div>

      {/* Stacked Queue Rows */}
      <div className="flex flex-col bg-surface divide-y divide-border-hairline">
        {queue.map((item) => (
          <QueueRowItem
            key={item.id}
            item={item}
            onTargetFormatChange={onTargetFormatChange}
            onRemove={onRemoveItem}
            onDownload={onDownloadItem}
          />
        ))}
      </div>

      {/* Bottom Batch Actions */}
      <div className="bg-surface-subtle p-3 sm:px-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-border-hairline">
        {/* Left: Global Target Switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-text-secondary">Batch convert to:</span>
          <div className="relative inline-flex items-center">
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  onSetGlobalTarget(e.target.value);
                  e.target.value = "";
                }
              }}
              className="appearance-none bg-surface border border-border-hairline rounded-lg pl-3 pr-7 py-1 text-xs font-mono text-text-primary hover:bg-surface-elevated transition-colors shadow-xs focus:outline-none cursor-pointer"
            >
              <option value="" disabled>
                Select target...
              </option>
              <option value="png">PNG (Images)</option>
              <option value="jpg">JPG (Images)</option>
              <option value="webp">WEBP (Images)</option>
              <option value="pdf">PDF (Images)</option>
              <option value="mp4">MP4 (Video)</option>
              <option value="mp3">MP3 (Audio)</option>
              <option value="json">JSON (Data)</option>
              <option value="yaml">YAML (Data)</option>
              <option value="toml">TOML (Data)</option>
              <option value="csv">CSV (Data)</option>
              <option value="html">HTML (Data/Text)</option>
              <option value="zip">ZIP (Archive)</option>
              <option value="tar.gz">TAR.GZ (Archive)</option>
              <option value="woff2">WOFF2 (Font)</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-text-secondary absolute right-2 pointer-events-none" />
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClearAll}
            disabled={isConvertingAll}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-border-hairline hover:bg-surface-elevated text-xs text-text-secondary hover:text-text-primary transition-colors disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All</span>
          </button>

          <button
            type="button"
            onClick={onConvertAll}
            disabled={pendingCount === 0 || isConvertingAll}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg bg-signal-orange text-white text-xs font-medium hover:opacity-90 active:scale-95 transition-all shadow-xs disabled:opacity-40"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isConvertingAll ? "animate-spin" : ""}`}
            />
            <span>
              {isConvertingAll
                ? "Converting..."
                : `Convert All (${pendingCount})`}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
