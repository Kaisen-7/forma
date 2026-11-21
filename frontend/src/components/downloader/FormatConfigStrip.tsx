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
    <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1 px-0.5">
      {/* Format Segmented Tabs */}
      <div className="inline-flex items-center p-0.5 rounded-lg bg-surface-subtle border border-border-hairline">
        <button
          type="button"
          onClick={() => onModeChange("video_mp4")}
          className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
            mode === "video_mp4"
              ? "bg-text-primary text-surface shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Video MP4
        </button>
        <button
          type="button"
          onClick={() => onModeChange("audio_mp3")}
          className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
            mode === "audio_mp3"
              ? "bg-text-primary text-surface shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Audio MP3
        </button>
        <button
          type="button"
          onClick={() => onModeChange("photo")}
          className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
            mode === "photo"
              ? "bg-text-primary text-surface shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Photo / Carousel
        </button>
      </div>

      {/* Technical Spec Dropdowns */}
      <div className="flex items-center gap-2">
        {mode === "video_mp4" && (
          <div className="relative inline-flex items-center">
            <select
              value={quality}
              onChange={(e) => onQualityChange(e.target.value)}
              className="appearance-none bg-surface border border-border-hairline rounded-md pl-2 pr-6 py-1 text-xs font-mono text-text-primary hover:bg-surface-subtle transition-colors shadow-sm focus:outline-none cursor-pointer"
            >
              {qualities.map((q) => (
                <option key={q} value={q}>
                  RES: {q}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-text-secondary absolute right-1.5 pointer-events-none" />
          </div>
        )}

        {mode === "audio_mp3" && (
          <div className="relative inline-flex items-center">
            <select
              value={audioBitrate}
              onChange={(e) => onAudioBitrateChange(e.target.value)}
              className="appearance-none bg-surface border border-border-hairline rounded-md pl-2 pr-6 py-1 text-xs font-mono text-text-primary hover:bg-surface-subtle transition-colors shadow-sm focus:outline-none cursor-pointer"
            >
              <option value="320k">BITRATE: 320 kbps</option>
              <option value="256k">BITRATE: 256 kbps</option>
              <option value="192k">BITRATE: 192 kbps</option>
              <option value="128k">BITRATE: 128 kbps</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-text-secondary absolute right-1.5 pointer-events-none" />
          </div>
        )}

        <div className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface border border-border-hairline font-mono text-xs text-text-secondary shadow-sm">
          <span>CODEC:</span>
          <span className="font-semibold text-text-primary">
            {mode === "audio_mp3" ? "MP3 LAME" : mode === "photo" ? "JPG / ZIP" : "H.264 / AAC"}
          </span>
        </div>
      </div>
    </div>
  );
}
