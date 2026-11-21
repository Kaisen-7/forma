"use client";

import { ChevronDown, RefreshCw } from "lucide-react";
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
    <section className="w-full flex flex-col rounded-xl bg-surface border border-border-hairline shadow-sm overflow-hidden mb-6">
      {/* Queue Metapanel Header */}
      <div className="bg-surface-subtle px-4 py-3 flex items-center justify-between font-mono text-xs uppercase text-text-secondary border-b border-border-hairline">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-text-primary" />
          <span className="text-text-primary font-semibold tracking-wider">
            ACTIVE QUEUE ({queue.length})
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-12 font-medium">
          <span className="w-28 text-center">TARGET FORMAT</span>
          <span className="w-40 text-right">STATUS / CONTROL</span>
        </div>
      </div>

      {/* Stacked Queue Rows */}
      <div className="flex flex-col bg-surface">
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

      {/* Integrated Tactile Action Deck (Bottom Dock) */}
      <div className="bg-surface-subtle p-3 sm:px-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-border-hairline">
        {/* Left: Queue Inventory + Global Target Switch */}
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-mono text-[11px] uppercase tracking-wider text-text-secondary">
            {queue.length} FILES · {formatBytes(totalBytes)} TOTAL
          </span>
          <div className="h-3 w-[1px] bg-border-hairline hidden sm:block" />
          <div className="relative inline-flex items-center">
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  onSetGlobalTarget(e.target.value);
                  e.target.value = "";
                }
              }}
              className="appearance-none bg-surface border border-border-hairline rounded pl-2.5 pr-6 py-1 font-mono text-xs text-text-primary hover:bg-surface-container transition-all shadow-[0_1px_0_0_rgba(18,18,17,0.06)] focus:outline-none cursor-pointer"
            >
              <option value="" disabled>
                Convert all to...
              </option>
              <option value="pdf">All to PDF (Documents & Images)</option>
              <option value="webp">All to WEBP (Images)</option>
              <option value="mp4">All to MP4 (Videos)</option>
              <option value="mp3">All to MP3 (Audio)</option>
              <option value="xlsx">All to XLSX (Spreadsheets)</option>
              <option value="json">All to JSON (Structured Data)</option>
              <option value="zip">All to ZIP (Archives)</option>
              <option value="woff2">All to WOFF2 (Fonts)</option>
              <option value="epub">All to EPUB (E-Books)</option>
              <option value="obj">All to OBJ (3D Models)</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-text-secondary absolute right-1.5 pointer-events-none" />
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClearAll}
            className="px-3 py-1.5 rounded text-xs text-text-secondary hover:text-text-primary hover:bg-surface-container transition-colors"
          >
            Clear All
          </button>
          <button
            type="button"
            onClick={onConvertAll}
            disabled={isConvertingAll || pendingCount === 0}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-signal-orange text-white text-xs font-medium shadow-[0_1px_0_0_rgba(18,18,17,0.12)] hover:opacity-95 active:translate-y-[1px] transition-all disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isConvertingAll ? "animate-spin" : ""}`}
            />
            <span>
              {isConvertingAll
                ? "Converting Queue..."
                : `Convert All (${pendingCount} remaining)`}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
