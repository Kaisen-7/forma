"use client";

import { ChevronDown } from "lucide-react";

interface FormatConfigStripProps {
  mode: "video_mp4" | "audio_mp3";
  onModeChange: (mode: "video_mp4" | "audio_mp3") => void;
  quality: string;
  onQualityChange: (quality: string) => void;
  availableQualities?: string[];
  audioBitrate: string;
  onAudioBitrateChange: (bitrate: string) => void;
}

export function FormatConfigStrip({
  mode,
  onModeChange,
  quality,
  onQualityChange,
  availableQualities = [],
  audioBitrate,
  onAudioBitrateChange,
}: FormatConfigStripProps) {
  const qualities =
    availableQualities.length > 0
      ? availableQualities
      : ["1080p FHD", "720p HD", "480p", "Best Available"];

  return (
    <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
      {/* Format Segmented Tabs */}
      <div className="inline-flex items-center p-1 rounded-xl bg-surface border border-border-hairline w-full sm:w-auto">
        <button
          type="button"
          onClick={() => onModeChange("video_mp4")}
          className={`flex-1 sm:flex-none px-3.5 min-h-[44px] rounded-lg text-xs font-medium transition-all ${
            mode === "video_mp4"
              ? "bg-text-primary text-surface shadow-xs font-semibold"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Video (MP4)
        </button>
        <button
          type="button"
          onClick={() => onModeChange("audio_mp3")}
          className={`flex-1 sm:flex-none px-3.5 min-h-[44px] rounded-lg text-xs font-medium transition-all ${
            mode === "audio_mp3"
              ? "bg-text-primary text-surface shadow-xs font-semibold"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Audio (MP3)
        </button>
      </div>

      {/* Quick Stream Parameters & Lite Cap Note */}
      <div className="flex items-center gap-2.5 self-end sm:self-auto">
        <span className="text-[11px] font-mono text-text-secondary hidden sm:inline">
          Max 150 MB · Video & Audio
        </span>

        {mode === "video_mp4" && (
          <div className="relative inline-flex items-center">
            <select
              value={quality}
              onChange={(e) => onQualityChange(e.target.value)}
              className="appearance-none bg-surface border border-border-hairline rounded-lg pl-3 pr-7 min-h-[44px] text-sm sm:text-xs font-mono text-text-primary hover:bg-surface-subtle transition-colors shadow-xs focus:outline-none cursor-pointer"
            >
              {qualities.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-text-secondary absolute right-2 pointer-events-none" />
          </div>
        )}

        {mode === "audio_mp3" && (
          <div className="relative inline-flex items-center">
            <select
              value={audioBitrate}
              onChange={(e) => onAudioBitrateChange(e.target.value)}
              className="appearance-none bg-surface border border-border-hairline rounded-lg pl-3 pr-7 min-h-[44px] text-sm sm:text-xs font-mono text-text-primary hover:bg-surface-subtle transition-colors shadow-xs focus:outline-none cursor-pointer"
            >
              <option value="320k">320 kbps (High)</option>
              <option value="256k">256 kbps</option>
              <option value="192k">192 kbps</option>
              <option value="128k">128 kbps (Light)</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-text-secondary absolute right-2 pointer-events-none" />
          </div>
        )}
      </div>
    </div>
  );
}
