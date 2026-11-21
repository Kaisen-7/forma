"use client";

import { Download, FileImage, Headphones, Loader2, Play } from "lucide-react";
import { formatDuration } from "@/lib/formats";
import { ProbeData } from "@/types";

interface MediaPreviewCardProps {
  data: ProbeData;
  onDownload: (mode?: "video_mp4" | "audio_mp3" | "photo") => void;
  isDownloading: boolean;
  downloadProgress: number;
  downloadStatusMessage?: string;
  statusMessage?: string;
}

export function MediaPreviewCard({
  data,
  onDownload,
  isDownloading,
  downloadProgress,
  downloadStatusMessage,
  statusMessage,
}: MediaPreviewCardProps) {
  const activeMessage = downloadStatusMessage || statusMessage || "";
  return (
    <section className="w-full bg-surface rounded-xl p-4 border border-border-hairline shadow-sm mb-6 transition-all">
      <div className="flex flex-col md:flex-row gap-5">
        {/* Media Thumbnail Preview Bay */}
        <div className="relative w-full md:w-[320px] aspect-video rounded-lg overflow-hidden bg-text-primary shrink-0 group border border-border-hairline">
          {data.thumbnail_url ? (
            <img
              src={data.thumbnail_url}
              alt={data.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-text-secondary bg-surface-subtle">
              <Play className="w-10 h-10 opacity-30" />
            </div>
          )}

          {/* Technical Spec Overlay Tags */}
          <div className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-sm text-white font-mono text-[10px] tracking-wider uppercase font-medium">
            {data.available_qualities[0] || "HD READY"}
          </div>

          {data.duration_seconds && (
            <div className="absolute bottom-2 right-2 z-10 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm text-white font-mono text-[10px] font-semibold tracking-wide">
              {formatDuration(data.duration_seconds)}
            </div>
          )}

          {/* Decorative playhead indicator */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
            <div className="h-full bg-signal-orange w-1/4" />
          </div>
        </div>

        {/* Media Details & Stream Options Bay */}
        <div className="flex flex-col justify-between flex-1 min-w-0">
          {/* Metadata Header */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-primary">
                <span className="w-1.5 h-1.5 rounded-full bg-signal-orange" />
                <span className="font-mono text-[10px] font-bold tracking-widest uppercase">
                  {data.detected_platform_name || data.platform}
                </span>
                {data.detected_engine && (
                  <span className="text-[10px] text-text-secondary font-mono border-l border-border-hairline pl-1.5 opacity-80">
                    {data.detected_engine}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 text-text-secondary font-mono text-xs">
                <span>LOSSLESS PARSED</span>
              </div>
            </div>

            <h2 className="font-semibold text-lg text-text-primary tracking-tight mt-1 line-clamp-2 leading-snug">
              {data.title}
            </h2>
            <p className="text-sm text-text-secondary truncate mt-0.5">
              <span className="text-text-primary font-medium">{data.uploader}</span>
              {data.item_count > 1 && ` · ${data.item_count} items detected`}
            </p>
          </div>

          {/* Download Options Stack */}
          <div className="flex flex-col gap-2 mt-4 pt-1">
            {/* Primary Video Option */}
            <div className="flex items-center justify-between p-2 rounded-lg bg-surface-subtle border border-border-hairline hover:bg-surface-container transition-colors">
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-text-primary">
                    MP4 VIDEO
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-surface border border-border-hairline text-text-primary font-mono text-[10px] font-medium shadow-sm">
                    {data.available_qualities[0] || "1080p FHD"}
                  </span>
                  <span className="font-mono text-xs text-text-secondary">AAC 320k</span>
                </div>
                <span className="font-mono text-[11px] text-text-secondary">
                  Direct Stream Remux
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDownload("video_mp4")}
                disabled={isDownloading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-signal-orange text-white text-xs font-medium hover:opacity-95 active:translate-y-[1px] transition-all shadow-sm disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>

            {/* Secondary Audio Option */}
            <div className="flex items-center justify-between p-2 rounded-lg hover:bg-surface-subtle border border-transparent hover:border-border-hairline transition-colors">
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-medium text-text-primary">
                    MP3 AUDIO
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-surface border border-border-hairline text-text-secondary font-mono text-[10px]">
                    320 kbps
                  </span>
                </div>
                <span className="font-mono text-[11px] text-text-secondary">
                  High-Fidelity Transcode
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDownload("audio_mp3")}
                disabled={isDownloading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface border border-border-hairline text-text-primary text-xs font-medium hover:bg-surface-subtle active:translate-y-[1px] transition-all shadow-sm disabled:opacity-50"
              >
                <Headphones className="w-3.5 h-3.5 text-text-secondary" />
                <span>Extract Audio</span>
              </button>
            </div>

            {/* Photo / Gallery Option if available */}
            {data.thumbnail_url && (
              <div className="flex items-center justify-between p-2 rounded-lg hover:bg-surface-subtle border border-transparent hover:border-border-hairline transition-colors">
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-medium text-text-primary">
                      PHOTO / COVER ART
                    </span>
                    <span className="font-mono text-xs text-text-secondary">
                      Max Resolution
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-text-secondary">
                    Lossless JPG Extraction
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDownload("photo")}
                  disabled={isDownloading}
                  className="flex items-center gap-1 px-2.5 py-1 rounded text-text-secondary hover:text-text-primary hover:bg-surface transition-colors font-mono text-xs border border-transparent hover:border-border-hairline"
                >
                  <FileImage className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Download Progress Indicator Bar */}
      {isDownloading && (
        <div className="mt-4 pt-3 border-t border-border-hairline">
          <div className="flex items-center justify-between font-mono text-xs text-text-secondary mb-1.5">
            <span className="flex items-center gap-1.5 text-text-primary font-medium">
              <Loader2 className="w-3 h-3 text-signal-orange animate-spin" />
              <span>{activeMessage || "Processing payload..."}</span>
            </span>
            <span className="text-signal-orange font-semibold">
              {downloadProgress}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-surface-subtle rounded-full overflow-hidden border border-border-hairline/60">
            <div
              className="h-full bg-signal-orange rounded-full transition-all duration-300"
              style={{ width: `${downloadProgress}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
