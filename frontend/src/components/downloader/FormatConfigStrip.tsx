"use client";

import { ChevronDown } from "lucide-react";

interface FormatConfigStripProps {
  mode: "video_mp4" | "audio_mp3" | "photo";
  onModeChange: (mode: "video_mp4" | "audio_mp3" | "photo") => void;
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
          className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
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
          className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
            mode === "audio_mp3"
              ? "bg-text-primary text-surface shadow-xs font-semibold"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Audio (MP3)
        </button>
        <button
          type="button"
          onClick={() => onModeChange("photo")}
          className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
            mode === "photo"
              ? "bg-text-primary text-surface shadow-xs font-semibold"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Photos
        </button>
      </div>

      {/* Quick Stream Parameters */}
      <div className="flex items-center gap-2 self-end sm:self-auto">
        {mode === "video_mp4" && (
          <div className="relative inline-flex items-center">
            <select
              value={quality}
              onChange={(e) => onQualityChange(e.target.value)}
              className="appearance-none bg-surface border border-border-hairline rounded-lg pl-3 pr-7 py-1.5 text-xs font-mono text-text-primary hover:bg-surface-subtle transition-colors shadow-xs focus:outline-none cursor-pointer"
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
              className="appearance-none bg-surface border border-border-hairline rounded-lg pl-3 pr-7 py-1.5 text-xs font-mono text-text-primary hover:bg-surface-subtle transition-colors shadow-xs focus:outline-none cursor-pointer"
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
