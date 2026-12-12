"use client";

import {
  Archive,
  BookOpen,
  Box,
  ChevronDown,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  Presentation,
  Table,
  Type,
  X,
} from "lucide-react";
import { formatBytes, getFormatInfo } from "@/lib/formats";
import { ConversionQueueItem } from "@/types";

interface QueueRowItemProps {
  item: ConversionQueueItem;
  onTargetFormatChange: (id: string, target: string) => void;
  onRemove: (id: string) => void;
  onDownload: (id: string) => void;
}

export function QueueRowItem({
  item,
  onTargetFormatChange,
  onRemove,
  onDownload,
}: QueueRowItemProps) {
  const info = getFormatInfo(item.originalName);

  const renderIcon = () => {
    switch (info?.category) {
      case "video":
        return <Film className="w-4 h-4 text-signal-orange" />;
      case "audio":
        return <Music className="w-4 h-4 text-blue-500" />;
      case "image":
        return <ImageIcon className="w-4 h-4 text-emerald-500" />;
      case "spreadsheet_data":
        return <Table className="w-4 h-4 text-green-500" />;
      case "presentation":
        return <Presentation className="w-4 h-4 text-amber-500" />;
      case "ebook":
        return <BookOpen className="w-4 h-4 text-indigo-500" />;
      case "font":
        return <Type className="w-4 h-4 text-purple-500" />;
      case "3d_cad":
        return <Box className="w-4 h-4 text-cyan-500" />;
      case "archive":
        return <Archive className="w-4 h-4 text-text-primary" />;
      default:
        return <FileText className="w-4 h-4 text-text-primary" />;
    }
  };

  const isConverting = item.status === "processing" || item.status === "uploading";

  return (
    <div className="relative flex flex-col sm:flex-row sm:items-center justify-between p-3.5 sm:p-4 gap-3 transition-colors hover:bg-surface-subtle/40">
      {/* Top Indeterminate Progress Bar when in progress */}
      {isConverting && (
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-surface-subtle overflow-hidden">
          <div className="h-full w-1/2 bg-signal-orange animate-pulse" />
        </div>
      )}

      {/* File Info Left */}
      <div className="flex items-center gap-3 min-w-0 sm:w-5/12">
        <div className="w-9 h-9 rounded-xl bg-surface-subtle border border-border-hairline flex items-center justify-center shrink-0">
          {renderIcon()}
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-xs sm:text-sm text-text-primary font-medium truncate" title={item.originalName}>
            {item.originalName}
          </span>
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-text-secondary truncate mt-0.5">
            <span>{formatBytes(item.sizeBytes)}</span>
            {info?.recommended_engine && info.recommended_engine.length > 0 && (
              <>
                <span>·</span>
                <span className="text-signal-orange font-medium">
                  {info.recommended_engine[0]}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Conversion Target Indicator Center */}
      <div className="flex items-center justify-start sm:justify-center gap-2 sm:w-3/12">
        <span className="font-mono text-xs text-text-secondary">→</span>
        <div className="relative inline-flex items-center">
          <select
            value={item.targetFormat}
            onChange={(e) => onTargetFormatChange(item.id, e.target.value)}
            disabled={item.status !== "pending" || item.availableTargets.length === 0}
            className="appearance-none bg-surface-subtle border border-border-hairline rounded-lg pl-3 pr-7 min-h-[44px] font-mono text-sm sm:text-xs text-text-primary hover:bg-surface-elevated transition-colors focus:outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {item.availableTargets.length === 0 ? (
              <option value="">N/A</option>
            ) : (
              item.availableTargets.map((t) => (
                <option key={t} value={t}>
                  {t.toUpperCase()}
                </option>
              ))
            )}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-text-secondary absolute right-2 pointer-events-none" />
        </div>
      </div>

      {/* Status & Action Right */}
      <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:w-4/12">
        {item.status === "completed" && (
          <>
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 text-xs font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span>Done</span>
            </div>
            <button
              type="button"
              onClick={() => onDownload(item.id)}
              className="flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg bg-text-primary text-surface text-xs font-medium hover:opacity-90 transition-all shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </>
        )}

        {isConverting && (
          <>
            <span className="flex items-center gap-1.5 font-mono text-xs text-signal-orange font-medium truncate max-w-[140px]">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>{item.statusText || "Converting..."}</span>
            </span>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              title="Remove"
              className="w-7 h-7 rounded-lg bg-surface-subtle border border-border-hairline hover:bg-surface-elevated text-text-secondary hover:text-text-primary flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {item.status === "pending" && (
          <>
            <span className="text-xs text-text-secondary">Ready</span>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              title="Remove file"
              className="w-7 h-7 rounded-lg bg-surface-subtle border border-border-hairline hover:bg-surface-elevated text-text-secondary hover:text-text-primary flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {item.status === "failed" && (
          <>
            <span
              className="text-xs text-red-500 font-medium truncate max-w-[130px]"
              title={item.error || "Failed"}
            >
              {item.error || "Failed"}
            </span>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              title="Remove failed file"
              className="w-7 h-7 rounded-lg bg-surface-subtle border border-border-hairline hover:bg-surface-elevated text-text-secondary hover:text-text-primary flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
