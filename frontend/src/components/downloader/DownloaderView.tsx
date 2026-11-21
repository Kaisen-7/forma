"use client";

import { useEffect, useRef, useState } from "react";
import { getFileDownloadUrl, getJobStatus, probeMedia, startDownload } from "@/lib/api";
import { ProbeData } from "@/types";
import { FormatConfigStrip } from "./FormatConfigStrip";
import { MediaPreviewCard } from "./MediaPreviewCard";
import { UrlInputBar } from "./UrlInputBar";

interface DownloaderViewProps {
  onQueueUpdate?: (count: number) => void;
}

export function DownloaderView({ onQueueUpdate }: DownloaderViewProps) {
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<"video_mp4" | "audio_mp3" | "photo">("video_mp4");
  const [quality, setQuality] = useState("1080p FHD");
  const [audioBitrate, setAudioBitrate] = useState("320k");

  const [isProbing, setIsProbing] = useState(false);
  const [probeData, setProbeData] = useState<ProbeData | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadJobId, setDownloadJobId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStatusMessage, setDownloadStatusMessage] = useState("");

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const handleFetch = async () => {
    if (!url.trim()) return;
    setIsProbing(true);
    setProbeError(null);
    setProbeData(null);

    try {
      const data = await probeMedia(url.trim());
      setProbeData(data);
      if (data.available_qualities && data.available_qualities.length > 0) {
        setQuality(data.available_qualities[0]);
      }
    } catch (err: any) {
      setProbeError(err.message || "Failed to inspect media URL.");
    } finally {
      setIsProbing(false);
    }
  };

  const handleStartDownload = async (requestedMode?: "video_mp4" | "audio_mp3" | "photo") => {
    const activeMode = requestedMode || mode;
    setIsDownloading(true);
    setDownloadProgress(5);
    setDownloadStatusMessage("Initiating retrieval pipeline...");

    try {
      const { job_id } = await startDownload(
        url.trim(),
        activeMode,
        quality,
        audioBitrate
      );
      setDownloadJobId(job_id);
      if (onQueueUpdate) onQueueUpdate(1);

      // Start polling status
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await getJobStatus(job_id);
          setDownloadProgress(status.progress);
          setDownloadStatusMessage(status.message || "Processing...");

          if (status.status === "completed") {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            setIsDownloading(false);
            setDownloadProgress(100);
            setDownloadStatusMessage("Download complete!");
            if (onQueueUpdate) onQueueUpdate(0);

            // Trigger file download
            const link = document.createElement("a");
            link.href = getFileDownloadUrl(job_id);
            link.download = status.result?.filename || "download";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          } else if (status.status === "failed") {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            setIsDownloading(false);
            setDownloadStatusMessage(`Failed: ${status.error || "Unknown error"}`);
            if (onQueueUpdate) onQueueUpdate(0);
          }
        } catch (e: any) {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setIsDownloading(false);
          setDownloadStatusMessage(`Polling error: ${e.message}`);
          if (onQueueUpdate) onQueueUpdate(0);
        }
      }, 1000);
    } catch (err: any) {
      setIsDownloading(false);
      setDownloadStatusMessage(`Error: ${err.message}`);
    }
  };

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  return (
    <div className="flex flex-col w-full pb-16">
      {/* 1. Header Spec */}
      <section className="flex flex-col items-center text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-subtle border border-border-hairline mb-3 text-text-secondary">
          <span className="w-1.5 h-1.5 rounded-full bg-signal-orange animate-pulse" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-text-primary">
            CORE ENGINE ONLINE
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold text-text-primary tracking-tight max-w-[620px]">
          Grab media from anywhere.
        </h1>
        <div className="flex items-center justify-center gap-2 mt-2 font-mono text-xs text-text-secondary tracking-normal flex-wrap">
          <span>VIDEO</span>
          <span className="text-text-secondary/40">•</span>
          <span>AUDIO</span>
          <span className="text-text-secondary/40">•</span>
          <span>PHOTO</span>
          <span className="text-text-secondary/40">—</span>
          <span>NO WATERMARKS</span>
          <span className="text-text-secondary/40">•</span>
          <span className="text-text-primary font-medium">AUTO-DELETED IN 30M</span>
        </div>
      </section>

      {/* 2. URL Input Omni-Dock & Format Strip */}
      <section className="w-full flex flex-col gap-2 mb-6">
        <UrlInputBar
          url={url}
          onUrlChange={setUrl}
          onFetch={handleFetch}
          isLoading={isProbing}
        />

        <FormatConfigStrip
          mode={mode}
          onModeChange={setMode}
          quality={quality}
          onQualityChange={setQuality}
          availableQualities={probeData?.available_qualities || []}
          audioBitrate={audioBitrate}
          onAudioBitrateChange={setAudioBitrate}
        />

        {probeError && (
          <div className="mt-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 font-mono text-xs">
            {probeError}
          </div>
        )}
      </section>

      {/* 3. Fetched Preview Card */}
      {probeData && (
        <MediaPreviewCard
          data={probeData}
          onDownload={handleStartDownload}
          isDownloading={isDownloading}
          downloadProgress={downloadProgress}
          downloadStatusMessage={downloadStatusMessage}
        />
      )}

      {/* 4. Inspection Bento Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-10">
        <div className="p-4 rounded-xl bg-surface border border-border-hairline shadow-sm flex flex-col justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-text-secondary mb-2">
            AUDIO CHANNEL MAP
          </span>
          <div>
            <div className="text-base font-semibold text-text-primary">2.0 Stereo</div>
            <div className="font-mono text-[11px] text-text-secondary mt-0.5">
              48,000 Hz · 32-bit Float Internal
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-hairline shadow-sm flex flex-col justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-text-secondary mb-2">
            CONTAINER INTEGRITY
          </span>
          <div>
            <div className="text-base font-semibold text-text-primary">Lossless Clean</div>
            <div className="font-mono text-[11px] text-text-secondary mt-0.5">
              Zero Metadata Leak · No Tracking ID
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-hairline shadow-sm flex flex-col justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-text-secondary mb-2">
            DISPOSITION POLICY
          </span>
          <div>
            <div className="text-base font-semibold text-text-primary">Ephemeral TTL</div>
            <div className="font-mono text-[11px] text-text-secondary mt-0.5">
              Auto-purged after 30 minutes
            </div>
          </div>
        </div>
      </section>

      {/* 5. Supported Sources Footer */}
      <footer className="w-full flex flex-col items-center gap-3 pt-6 text-center border-t border-border-hairline/60">
        <div className="font-mono text-xs text-text-secondary uppercase tracking-widest flex items-center gap-2">
          <span className="font-semibold text-text-primary">+1,000 SUPPORTED SOURCES</span>
          <span>•</span>
          <span>CLIENT-SIDE VERIFIED</span>
        </div>

        <div className="flex items-center justify-center flex-wrap gap-x-5 gap-y-2 text-text-secondary text-xs font-mono font-medium opacity-80">
          <span>YOUTUBE</span>
          <span>TIKTOK</span>
          <span>INSTAGRAM</span>
          <span>X / TWITTER</span>
          <span>REDDIT</span>
          <span>PINTEREST</span>
          <span>SOUNDCLOUD</span>
          <span>VIMEO</span>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-subtle border border-border-hairline font-mono text-[11px] text-text-secondary mt-2">
          <span className="w-1.5 h-1.5 rounded-full bg-technical-green animate-pulse" />
          <span className="text-text-primary font-medium">Pipeline: Healthy</span>
          <span>•</span>
          <span>Engine FFmpeg & yt-dlp Active</span>
        </div>
      </footer>
    </div>
  );
}
