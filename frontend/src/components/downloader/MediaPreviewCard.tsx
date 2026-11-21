"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, FileImage, Headphones, Loader2, Play, QrCode, X } from "lucide-react";
import QRCode from "qrcode";
import { formatDuration } from "@/lib/formats";
import { CompletedJobInfo, ProbeData } from "@/types";

interface MediaPreviewCardProps {
  data: ProbeData;
  url?: string;
  onDownload: (mode?: "video_mp4" | "audio_mp3" | "photo") => void;
  isDownloading: boolean;
  downloadProgress: number;
  downloadStatusMessage?: string;
  statusMessage?: string;
  completedJob?: CompletedJobInfo | null;
}

export function MediaPreviewCard({
  data,
  url,
  onDownload,
  isDownloading,
  downloadProgress,
  downloadStatusMessage,
  statusMessage,
  completedJob,
}: MediaPreviewCardProps) {
  const activeMessage = downloadStatusMessage || statusMessage || "";
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    if (showQrModal && (url || data.thumbnail_url)) {
      const targetPayload = url || data.thumbnail_url || "";
      QRCode.toDataURL(targetPayload, {
        width: 256,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#FFFFFF",
        },
      })
        .then(setQrDataUrl)
        .catch(() => setQrDataUrl(""));
    }
  }, [showQrModal, url, data.thumbnail_url]);

  return (
    <section className="w-full bg-surface rounded-2xl p-4 sm:p-5 border border-border-hairline shadow-xs transition-all relative">
      <div className="flex flex-col md:flex-row gap-5">
        {/* Media Thumbnail */}
        <div className="relative w-full md:w-[300px] aspect-video rounded-xl overflow-hidden bg-surface-subtle shrink-0 group border border-border-hairline">
          {data.thumbnail_url ? (
            <img
              src={data.thumbnail_url}
              alt={data.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-text-secondary bg-surface-subtle">
              <Play className="w-8 h-8 opacity-40" />
            </div>
          )}

          {data.available_qualities && data.available_qualities.length > 0 && (
            <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs text-white font-mono text-[10px] uppercase font-medium">
              {data.available_qualities[0]}
            </div>
          )}

          {data.duration_seconds && (
            <div className="absolute bottom-2 right-2 z-10 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-xs text-white font-mono text-[10px] font-semibold">
              {formatDuration(data.duration_seconds)}
            </div>
          )}
        </div>

        {/* Media Details & Download Actions */}
        <div className="flex flex-col justify-between flex-1 min-w-0">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-surface-subtle border border-border-hairline text-text-primary text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-signal-orange" />
                <span>{data.detected_platform_name || data.platform}</span>
                {data.detected_engine && (
                  <span className="text-[10px] text-text-secondary font-mono border-l border-border-hairline pl-1.5">
                    {data.detected_engine.split(" / ")[0]}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                title="Open QR Code to scan on mobile"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-subtle hover:bg-surface border border-border-hairline text-text-secondary hover:text-text-primary transition-colors text-xs font-mono"
              >
                <QrCode className="w-3.5 h-3.5 text-signal-orange" />
                <span>Phone QR</span>
              </button>
            </div>

            <h2 className="font-semibold text-base sm:text-lg text-text-primary tracking-tight mt-1 line-clamp-2 leading-snug">
              {data.title}
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary truncate">
              <span className="text-text-primary font-medium">{data.uploader}</span>
              {data.item_count > 1 && ` · ${data.item_count} items`}
            </p>
          </div>

          {/* Download Options */}
          <div className="flex flex-col gap-2 mt-4 pt-2 border-t border-border-hairline/80">
            {/* Video Option */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-subtle border border-border-hairline hover:bg-surface-elevated transition-colors">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-text-primary">
                    Video (MP4)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-surface border border-border-hairline text-text-secondary font-mono text-[10px]">
                    {data.available_qualities[0] || "1080p FHD"}
                  </span>
                </div>
                <span className="text-[11px] text-text-secondary mt-0.5">
                  Full resolution with stereo audio
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDownload("video_mp4")}
                disabled={isDownloading}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-signal-orange text-white text-xs font-medium hover:opacity-90 active:scale-95 transition-all shadow-xs disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>

            {/* Audio Option */}
            <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-surface-subtle border border-transparent hover:border-border-hairline transition-colors">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-text-primary">
                    Audio Only (MP3)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-surface border border-border-hairline text-text-secondary font-mono text-[10px]">
                    320 kbps
                  </span>
                </div>
                <span className="text-[11px] text-text-secondary mt-0.5">
                  Lossless audio extraction
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDownload("audio_mp3")}
                disabled={isDownloading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border-hairline hover:border-text-primary/40 text-text-primary text-xs font-medium transition-colors disabled:opacity-50"
              >
                <Headphones className="w-3.5 h-3.5 text-signal-orange" />
                <span>Save MP3</span>
              </button>
            </div>

            {/* Photo / Gallery Option if applicable */}
            {(data.media_type === "photo" || data.item_count > 1) && (
              <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-surface-subtle border border-transparent hover:border-border-hairline transition-colors">
                <div className="flex flex-col">
                  <span className="text-xs font-medium text-text-primary">
                    Original Photos (ZIP)
                  </span>
                  <span className="text-[11px] text-text-secondary mt-0.5">
                    Original uncompressed gallery
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDownload("photo")}
                  disabled={isDownloading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border-hairline hover:border-text-primary/40 text-text-primary text-xs font-medium transition-colors disabled:opacity-50"
                >
                  <FileImage className="w-3.5 h-3.5" />
                  <span>Save Photos</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progress Bar when active */}
      {isDownloading && (
        <div className="mt-4 pt-3 border-t border-border-hairline">
          <div className="flex items-center justify-between font-mono text-xs text-text-secondary mb-1.5">
            <span className="flex items-center gap-2 text-text-primary font-medium">
              <Loader2 className="w-3.5 h-3.5 text-signal-orange animate-spin" />
              <span>{activeMessage || "Processing..."}</span>
            </span>
            <span className="text-signal-orange font-semibold">
              {downloadProgress}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-surface-subtle rounded-full overflow-hidden border border-border-hairline">
            <div
              className="h-full bg-signal-orange rounded-full transition-all duration-300"
              style={{ width: `${downloadProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Completed State Button */}
      {!isDownloading && completedJob && (
        <div className="mt-4 pt-3 border-t border-border-hairline flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="truncate">{completedJob.filename}</span>
          </div>
          <a
            href={completedJob.downloadUrl}
            download={completedJob.filename}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors shadow-xs shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save File</span>
          </a>
        </div>
      )}

      {/* QR Code Quick Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl p-5 border border-border-hairline shadow-xl max-w-xs w-full flex flex-col items-center gap-3 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-full flex items-center justify-between pb-2 border-b border-border-hairline">
              <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-signal-orange" />
                Scan to Open on Phone
              </span>
              <button
                onClick={() => setShowQrModal(false)}
                className="p-1 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-white rounded-xl border border-border-hairline shadow-inner">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code"
                  className="w-48 h-48 object-contain"
                />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center font-mono text-xs text-text-secondary">
                  Generating QR...
                </div>
              )}
            </div>

            <p className="text-xs text-text-secondary text-center">
              Scan with your mobile camera to view or download directly on your phone.
            </p>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2 rounded-xl bg-surface-subtle hover:bg-surface-container border border-border-hairline text-xs font-medium text-text-primary transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
