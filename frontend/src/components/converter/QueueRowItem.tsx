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
  Music,
  Presentation,
  Table,
  Type,
  X,
} from "lucide-react";
import { formatBytes, getFileCategory, getFormatInfo } from "@/lib/formats";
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
  const category = getFileCategory(item.originalName);
  const info = getFormatInfo(item.originalName);

  const renderIcon = () => {
    switch (category) {
      case "video":
        return <Film className="w-5 h-5 text-signal-orange" />;
      case "audio":
        return <Music className="w-5 h-5 text-technical-blue" />;
      case "image":
        return <ImageIcon className="w-5 h-5 text-technical-green" />;
      case "spreadsheet_data":
        return <Table className="w-5 h-5 text-emerald-500" />;
      case "presentation":
        return <Presentation className="w-5 h-5 text-amber-500" />;
      case "ebook":
        return <BookOpen className="w-5 h-5 text-indigo-500" />;
      case "font":
        return <Type className="w-5 h-5 text-purple-500" />;
      case "3d_cad":
        return <Box className="w-5 h-5 text-cyan-500" />;
      case "archive":
        return <Archive className="w-5 h-5 text-text-primary" />;
      default:
        return <FileText className="w-5 h-5 text-text-primary" />;
    }
  };

  const isConverting = item.status === "processing" || item.status === "uploading";

  return (
    <div className="relative flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-3 transition-colors hover:bg-surface-subtle/40 border-b border-border-hairline last:border-b-0">
      {/* Top Progress Bar when in progress */}
      {isConverting && (
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-surface-subtle overflow-hidden">
          <div
            className="h-full bg-signal-orange transition-all duration-300"
            style={{ width: `${item.progress}%` }}
          />
        </div>
      )}

      {/* File Info Left */}
      <div className="flex items-center gap-3 min-w-0 sm:w-1/3">
        <div className="w-10 h-10 rounded-lg bg-surface-subtle border border-border-hairline flex items-center justify-center shrink-0">
          {renderIcon()}
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-sm text-text-primary font-medium truncate" title={item.originalName}>
            {item.originalName}
          </span>
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-text-secondary truncate">
            <span>{formatBytes(item.sizeBytes)}</span>
            {info?.recommended_engine && info.recommended_engine.length > 0 && (
              <>
                <span>•</span>
                <span className="text-signal-orange/90 font-medium">
                  {info.recommended_engine[0]}
                </span>
              </>
            )}
            {info?.subcategory && (
              <>
                <span>•</span>
                <span className="truncate">{info.subcategory}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Conversion Target Indicator Center */}
      <div className="flex items-center justify-start sm:justify-center gap-2 sm:w-1/3">
        <span className="font-mono text-xs text-text-secondary">→</span>
        <div className="relative inline-flex items-center">
          <select
            value={item.targetFormat}
            onChange={(e) => onTargetFormatChange(item.id, e.target.value)}
            disabled={item.status !== "pending"}
            className="appearance-none bg-surface-subtle border border-border-hairline rounded pl-2.5 pr-6 py-1 font-mono text-xs text-text-primary hover:bg-surface-container transition-colors focus:outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {item.availableTargets.map((t) => (
              <option key={t} value={t}>
                {t.toUpperCase()}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-text-secondary absolute right-1.5 pointer-events-none" />
        </div>
      </div>

      {/* Status & Action Right */}
      <div className="flex items-center justify-between sm:justify-end gap-3 sm:w-1/3">
        {item.status === "completed" && (
          <>
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-subtle border border-border-hairline">
              <span className="w-1.5 h-1.5 rounded-full bg-technical-green animate-pulse" />
              <span className="font-mono text-xs text-text-primary uppercase tracking-wide">
                Done
              </span>
            </div>
            <button
              type="button"
              onClick={() => onDownload(item.id)}
              className="flex items-center gap-1.5 px-3 py-1 rounded bg-text-primary text-surface text-xs font-medium hover:opacity-90 transition-all active:translate-y-[1px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </>
        )}

        {isConverting && (
          <>
            <span className="font-mono text-xs text-signal-orange font-medium truncate max-w-[140px]">
              {item.progress}% · {item.statusText || "Converting"}
            </span>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              title="Abort conversion"
              className="w-7 h-7 rounded bg-surface-subtle border border-border-hairline hover:bg-surface-container text-text-secondary hover:text-text-primary flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {item.status === "pending" && (
          <>
            <span className="font-mono text-xs text-text-secondary">Pending</span>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              title="Remove file"
              className="w-7 h-7 rounded bg-surface-subtle border border-border-hairline hover:bg-surface-container text-text-secondary hover:text-text-primary flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {item.status === "failed" && (
          <>
            <span
              className="font-mono text-xs text-red-500 font-medium truncate max-w-[130px]"
              title={item.error || "Failed"}
            >
              Failed: {item.error || "Error"}
            </span>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              title="Remove failed file"
              className="w-7 h-7 rounded bg-surface-subtle border border-border-hairline hover:bg-surface-container text-text-secondary hover:text-text-primary flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
