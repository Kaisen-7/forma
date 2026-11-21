"use client";

import { Download, Film, Headphones, Loader2, Play, Sparkles, X } from "lucide-react";
import { formatDuration } from "@/lib/formats";
import { SearchItem } from "@/types";

interface SearchResultsTrayProps {
  results: SearchItem[];
  query: string;
  onDirectDownload: (url: string, mode: "video_mp4" | "audio_mp3") => void;
  onInspect: (url: string) => void;
  onClear: () => void;
  activeDownloadingUrl?: string | null;
  isDownloading?: boolean;
  downloadProgress?: number;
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
}: SearchResultsTrayProps) {
  if (!results || results.length === 0) return null;

  return (
    <div className="w-full bg-surface rounded-xl p-4 border border-border-hairline shadow-sm flex flex-col gap-3 animate-in fade-in duration-200">
      {/* Tray Header */}
      <div className="flex items-center justify-between pb-2 border-b border-border-hairline">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-signal-orange animate-pulse" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-text-primary">
            YouTube Search Results [{results.length}]
          </span>
          <span className="text-xs text-text-secondary truncate max-w-[200px] sm:max-w-xs font-mono">
            for "{query}"
          </span>
        </div>

        <button
          onClick={onClear}
          className="flex items-center gap-1 text-[11px] font-mono text-text-secondary hover:text-text-primary px-2 py-0.5 rounded hover:bg-surface-elevated transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          <span>Dismiss</span>
        </button>
      </div>

      {/* Results List */}
      <div className="flex flex-col gap-2.5">
        {results.map((item) => {
          const isItemActive = isDownloading && activeDownloadingUrl === item.url;

          return (
            <div
              key={item.id}
              className={`p-2.5 rounded-lg border transition-all flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between group ${
                isItemActive
                  ? "bg-accent-primary/5 border-signal-orange"
                  : "bg-surface-elevated/40 border-border-hairline hover:border-text-primary/20 hover:bg-surface-elevated/80"
              }`}
            >
              {/* Media Thumbnail & Meta */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {/* Thumbnail Bay */}
                <div className="relative w-28 sm:w-32 aspect-video rounded-md overflow-hidden bg-text-primary shrink-0 border border-border-hairline">
                  {item.thumbnail_url ? (
                    <img
                      src={item.thumbnail_url}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-text-secondary bg-surface-subtle">
                      <Play className="w-6 h-6 opacity-40" />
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
                <div className="flex flex-col min-w-0">
                  <h4
                    onClick={() => onInspect(item.url)}
                    className="text-xs sm:text-sm font-semibold text-text-primary line-clamp-2 hover:text-signal-orange cursor-pointer transition-colors leading-snug"
                    title={item.title}
                  >
                    {item.title}
                  </h4>
                  <div className="flex items-center gap-2 text-[11px] font-mono text-text-secondary mt-1">
                    <span className="truncate max-w-[150px]">{item.uploader}</span>
                    <span className="opacity-40">·</span>
                    <span className="text-signal-orange font-medium">YouTube</span>
                  </div>
                </div>
              </div>

              {/* Direct 1-Click Action Triggers */}
              <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto justify-end pt-1 sm:pt-0 border-t sm:border-t-0 border-border-hairline/60">
                {isItemActive ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface border border-signal-orange text-signal-orange font-mono text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Processing {downloadProgress}%</span>
                  </div>
                ) : (
                  <>
                    {/* Direct 1-Click MP3 Audio */}
                    <button
                      type="button"
                      onClick={() => onDirectDownload(item.url, "audio_mp3")}
                      disabled={isDownloading}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-surface-subtle hover:bg-surface-container border border-border-hairline text-text-primary hover:text-signal-orange font-mono text-xs transition-colors disabled:opacity-40"
                      title="Download as 320kbps MP3 Audio"
                    >
                      <Headphones className="w-3.5 h-3.5 text-signal-orange" />
                      <span>MP3</span>
                    </button>

                    {/* Direct 1-Click MP4 Video */}
                    <button
                      type="button"
                      onClick={() => onDirectDownload(item.url, "video_mp4")}
                      disabled={isDownloading}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-signal-orange text-white hover:opacity-90 font-medium text-xs transition-opacity shadow-sm disabled:opacity-40"
                      title="Download as Full HD MP4 Video"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>MP4</span>
                    </button>

                    {/* Inspect for more options */}
                    <button
                      type="button"
                      onClick={() => onInspect(item.url)}
                      disabled={isDownloading}
                      className="px-2 py-1.5 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-subtle font-mono text-xs transition-colors"
                      title="Inspect full streams & qualities"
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
