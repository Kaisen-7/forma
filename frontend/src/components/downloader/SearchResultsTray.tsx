"use client";

import { CheckCircle2, Download, Film, Headphones, Loader2, Play, X } from "lucide-react";
import { formatDuration } from "@/lib/formats";
import { CompletedJobInfo, SearchItem } from "@/types";

interface SearchResultsTrayProps {
  results: SearchItem[];
  query: string;
  onDirectDownload: (url: string, mode: "video_mp4" | "audio_mp3") => void;
  onInspect: (url: string) => void;
  onClear: () => void;
  activeDownloadingUrl?: string | null;
  isDownloading?: boolean;
  downloadProgress?: number;
  completedJob?: CompletedJobInfo | null;
}

export function SearchResultsTray({
  results,
  query,
  onDirectDownload,
  onInspect,
  onClear,
  activeDownloadingUrl,
  isDownloading,
  downloadProgress,
  completedJob,
}: SearchResultsTrayProps) {
  if (!results || results.length === 0) return null;

  return (
    <div className="w-full bg-surface rounded-2xl p-4 sm:p-5 border border-border-hairline shadow-xs flex flex-col gap-3 animate-in fade-in duration-200">
      {/* Tray Header */}
      <div className="flex items-center justify-between pb-2 border-b border-border-hairline">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-text-primary">
            Search Results ({results.length})
          </span>
          <span className="text-xs text-text-secondary truncate max-w-[180px] sm:max-w-xs">
            for "{query}"
          </span>
        </div>

        <button
          onClick={onClear}
          className="flex items-center gap-1 text-xs font-mono text-text-secondary hover:text-text-primary px-2 py-1 rounded-md hover:bg-surface-elevated transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {/* Results List */}
      <div className="flex flex-col gap-2">
        {results.map((item) => {
          const isItemActive = isDownloading && activeDownloadingUrl === item.url;
          const isItemCompleted = completedJob && completedJob.targetUrl === item.url;

          return (
            <div
              key={item.id}
              className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between group ${
                isItemActive
                  ? "bg-accent-primary/5 border-signal-orange"
                  : isItemCompleted
                  ? "bg-emerald-500/5 border-emerald-500/40"
                  : "bg-surface-subtle/50 border-border-hairline hover:border-text-primary/20 hover:bg-surface-subtle"
              }`}
            >
              {/* Media Thumbnail & Meta */}
              <div className="flex items-center gap-3 min-w-0 flex-1 w-full sm:w-auto">
                {/* Thumbnail */}
                <div
                  onClick={() => onInspect(item.url)}
                  className="relative w-24 sm:w-28 aspect-video rounded-lg overflow-hidden bg-surface-subtle shrink-0 border border-border-hairline cursor-pointer"
                >
                  {item.thumbnail_url ? (
                    <img
                      src={item.thumbnail_url}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-text-secondary">
                      <Play className="w-5 h-5 opacity-40" />
                    </div>
                  )}

                  {/* Duration Overlay */}
                  {item.duration_seconds && (
                    <div className="absolute bottom-1 right-1 px-1 py-0.2 rounded bg-black/80 text-white font-mono text-[9px] font-semibold">
                      {formatDuration(item.duration_seconds)}
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="flex flex-col min-w-0 flex-1">
                  <h4
                    onClick={() => onInspect(item.url)}
                    className="text-xs sm:text-sm font-medium text-text-primary line-clamp-2 hover:text-signal-orange cursor-pointer transition-colors leading-snug"
                    title={item.title}
                  >
                    {item.title}
                  </h4>
                  <div className="flex items-center gap-2 text-[11px] text-text-secondary mt-1">
                    <span className="truncate max-w-[140px]">{item.uploader}</span>
                    <span>·</span>
                    <span className="font-mono text-[10px]">YouTube</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-border-hairline/60">
                {isItemActive ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface border border-signal-orange text-signal-orange font-mono text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Processing {downloadProgress}%</span>
                  </div>
                ) : isItemCompleted ? (
                  <div className="flex items-center gap-2">
                    <a
                      href={completedJob.downloadUrl}
                      download={completedJob.filename}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors shadow-xs"
                      title="Download completed! Click to save"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Save File</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onInspect(item.url)}
                      className="px-2 py-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface text-xs transition-colors"
                      title="View all format options"
                    >
                      Details
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onDirectDownload(item.url, "audio_mp3")}
                      disabled={isDownloading}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-elevated border border-border-hairline text-text-primary hover:text-signal-orange text-xs font-medium transition-colors disabled:opacity-40"
                      title="Download MP3 Audio"
                    >
                      <Headphones className="w-3.5 h-3.5 text-signal-orange" />
                      <span>MP3</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDirectDownload(item.url, "video_mp4")}
                      disabled={isDownloading}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-signal-orange text-white hover:opacity-90 font-medium text-xs transition-opacity shadow-xs disabled:opacity-40"
                      title="Download MP4 Video"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>MP4</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspect(item.url)}
                      disabled={isDownloading}
                      className="px-2.5 py-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface text-xs transition-colors"
                      title="View all format options"
                    >
                      Details
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
