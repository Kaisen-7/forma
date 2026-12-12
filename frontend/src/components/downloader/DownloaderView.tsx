"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  Search,
  X,
} from "lucide-react";
import {
  downloadMediaFile,
  probeMedia,
  searchYouTube,
  triggerBrowserDownload,
} from "@/lib/api";
import { formatBytes } from "@/lib/formats";
import { detectPlatform, getAllCategories, getAllPlatforms } from "@/lib/platforms";
import { CompletedJobInfo, ProbeData, SearchItem } from "@/types";
import { FormatConfigStrip } from "./FormatConfigStrip";
import { MediaPreviewCard } from "./MediaPreviewCard";
import { SearchResultsTray } from "./SearchResultsTray";
import { UrlInputBar } from "./UrlInputBar";

interface DownloaderViewProps {
  onQueueUpdate?: (count: number) => void;
}

export function DownloaderView({ onQueueUpdate }: DownloaderViewProps) {
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<"video_mp4" | "audio_mp3">("video_mp4");
  const [quality, setQuality] = useState("1080p FHD");
  const [audioBitrate, setAudioBitrate] = useState("320k");

  const [isProbing, setIsProbing] = useState(false);
  const [probeData, setProbeData] = useState<ProbeData | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);

  // Search state
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [activeDownloadingUrl, setActiveDownloadingUrl] = useState<string | null>(null);

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadStatusMessage, setDownloadStatusMessage] = useState("");
  const [completedJob, setCompletedJob] = useState<CompletedJobInfo | null>(null);

  // Catalog Directory state
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<string>("all");

  const lastObjectUrlRef = useRef<string | null>(null);

  const categories = useMemo(() => getAllCategories(), []);
  const allPlatformsList = useMemo(() => getAllPlatforms(), []);

  useEffect(() => {
    if (onQueueUpdate) {
      onQueueUpdate(isDownloading ? 1 : 0);
    }
  }, [isDownloading, onQueueUpdate]);

  useEffect(() => {
    return () => {
      if (lastObjectUrlRef.current) {
        URL.revokeObjectURL(lastObjectUrlRef.current);
      }
    };
  }, []);

  // Auto-switch mode when user inputs a URL matching specialized platform (video/audio only in lite)
  useEffect(() => {
    if (!url.trim()) return;
    const detected = detectPlatform(url);
    if (detected?.default_mode === "audio_mp3") {
      setMode("audio_mp3");
    } else if (detected?.default_mode === "video_mp4") {
      setMode("video_mp4");
    }
  }, [url]);

  const handleFetch = async (overrideUrl?: string) => {
    const targetUrl = (overrideUrl || url).trim();
    if (!targetUrl) return;
    setIsProbing(true);
    setProbeError(null);
    setProbeData(null);

    try {
      const data = await probeMedia(targetUrl);
      setProbeData(data);
      if (data.available_qualities && data.available_qualities.length > 0) {
        setQuality(data.available_qualities[0]);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not retrieve media details.";
      setProbeError(message);
    } finally {
      setIsProbing(false);
    }
  };

  const handleSearch = async (query: string) => {
    if (!query.trim()) return;
    setIsSearching(true);
    setProbeError(null);
    setActiveSearchQuery(query.trim());

    try {
      const res = await searchYouTube(query.trim(), 10);
      setSearchResults(res.results || []);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not search YouTube.";
      setProbeError(message);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleStartDownload = async (
    requestedMode?: "video_mp4" | "audio_mp3",
    overrideUrl?: string
  ) => {
    const activeMode = requestedMode || mode;
    const targetUrl = (overrideUrl || url).trim();
    if (!targetUrl) return;

    setIsDownloading(true);
    setProbeError(null);
    setDownloadStatusMessage("Downloading media (up to 150 MB)...");
    setCompletedJob(null);

    if (lastObjectUrlRef.current) {
      URL.revokeObjectURL(lastObjectUrlRef.current);
      lastObjectUrlRef.current = null;
    }

    try {
      const result = await downloadMediaFile(
        targetUrl,
        activeMode,
        quality,
        audioBitrate
      );

      const objectUrl = triggerBrowserDownload(result.blob, result.filename);
      lastObjectUrlRef.current = objectUrl;

      setCompletedJob({
        jobId: `sync_${Date.now()}`,
        filename: result.filename,
        sizeBytes: result.sizeBytes,
        downloadUrl: objectUrl,
        targetUrl,
      });
      setDownloadStatusMessage("Download complete!");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to download media.";
      setProbeError(message);
    } finally {
      setIsDownloading(false);
      setActiveDownloadingUrl(null);
    }
  };

  const handleDirectDownloadFromSearch = async (
    targetUrl: string,
    targetMode: "video_mp4" | "audio_mp3"
  ) => {
    setActiveDownloadingUrl(targetUrl);
    setUrl(targetUrl);
    setMode(targetMode);
    await handleStartDownload(targetMode, targetUrl);
  };

  const handleInspectSearchResult = (targetUrl: string) => {
    setUrl(targetUrl);
    handleFetch(targetUrl);
  };

  // Filtered platforms for catalog directory
  const filteredPlatforms = useMemo(() => {
    return allPlatformsList.filter((p) => {
      const matchCat = activeCatalogCategory === "all" || p.category_id === activeCatalogCategory;
      const q = catalogSearch.toLowerCase().trim();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.domains.some((d) => d.toLowerCase().includes(q)) ||
        p.supported_content.some((c) => c.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [allPlatformsList, activeCatalogCategory, catalogSearch]);

  return (
    <div className="flex flex-col gap-6 w-full max-w-4xl mx-auto">
      {/* Search & URL Input Dock */}
      <UrlInputBar
        url={url}
        onUrlChange={setUrl}
        onFetch={() => handleFetch()}
        onSearch={handleSearch}
        isLoading={isProbing}
        isSearching={isSearching}
      />

      {/* YouTube Search Results */}
      {searchResults.length > 0 && (
        <SearchResultsTray
          results={searchResults}
          query={activeSearchQuery}
          onDirectDownload={handleDirectDownloadFromSearch}
          onInspect={handleInspectSearchResult}
          onClear={() => setSearchResults([])}
          activeDownloadingUrl={activeDownloadingUrl}
          isDownloading={isDownloading}
          completedJob={completedJob}
        />
      )}

      {/* Format Configuration Strip */}
      <FormatConfigStrip
        mode={mode}
        onModeChange={setMode}
        quality={quality}
        onQualityChange={setQuality}
        availableQualities={probeData?.available_qualities || []}
        audioBitrate={audioBitrate}
        onAudioBitrateChange={setAudioBitrate}
      />

      {/* Indeterminate Downloading Banner when downloading directly without preview card */}
      {isDownloading && !probeData && (
        <div className="w-full bg-surface border border-signal-orange/40 rounded-2xl p-4 flex items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-3 min-w-0">
            <Loader2 className="w-4 h-4 text-signal-orange animate-spin shrink-0" />
            <span className="text-xs font-mono text-text-primary truncate">
              {downloadStatusMessage || "Downloading media (max 150 MB)..."}
            </span>
          </div>
          <span className="text-[11px] font-mono text-signal-orange font-semibold shrink-0">
            SYNC
          </span>
        </div>
      )}

      {/* Completed Download Notification Banner */}
      {completedJob && (
        <div className="w-full bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-text-primary">
                  Download Ready
                </span>
                {completedJob.sizeBytes ? (
                  <span className="px-1.5 py-0.2 rounded bg-surface border border-border-hairline text-text-secondary font-mono text-[10px]">
                    {formatBytes(completedJob.sizeBytes)}
                  </span>
                ) : null}
              </div>
              <p className="text-xs font-mono text-text-secondary truncate mt-0.5">
                {completedJob.filename}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={completedJob.downloadUrl}
              download={completedJob.filename}
              className="flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save File</span>
            </a>
            <button
              onClick={() => setCompletedJob(null)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface transition-colors"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Error Alert */}
      {probeError && (
        <div className="w-full bg-red-500/10 border border-red-500/20 rounded-xl p-3.5 text-red-600 dark:text-red-400 text-xs font-mono flex items-center justify-between">
          <span>{probeError}</span>
          <button
            onClick={() => setProbeError(null)}
            className="hover:underline font-bold ml-2 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Media Preview Card */}
      {probeData && (
        <MediaPreviewCard
          data={probeData}
          url={url}
          onDownload={handleStartDownload}
          isDownloading={isDownloading}
          downloadStatusMessage={downloadStatusMessage}
          completedJob={completedJob}
        />
      )}

      {/* Supported Platforms Directory Reference */}
      <div className="w-full bg-surface rounded-2xl border border-border-hairline p-4 sm:p-5 transition-all">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowCatalog((prev) => !prev)}
            className="flex items-center gap-2 text-xs font-medium text-text-primary hover:text-signal-orange transition-colors"
          >
            {showCatalog ? (
              <ChevronDown className="w-4 h-4 text-signal-orange" />
            ) : (
              <ChevronRight className="w-4 h-4 text-text-secondary" />
            )}
            <span className="font-semibold">
              Supported Sites & Platforms ({allPlatformsList.length})
            </span>
          </button>

          <span className="text-[11px] text-text-secondary font-mono hidden sm:inline">
            Vercel Lite: Max 150 MB · Video/Audio (Docker Full for Photos)
          </span>
        </div>

        {showCatalog && (
          <div className="mt-4 pt-4 border-t border-border-hairline flex flex-col gap-4 animate-in fade-in duration-200">
            {/* Filter and Search */}
            <div className="flex flex-col sm:flex-row gap-2 justify-between items-stretch sm:items-center">
              {/* Category Pills */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setActiveCatalogCategory("all")}
                  className={`px-3 min-h-[40px] text-xs rounded-lg font-mono transition-colors ${
                    activeCatalogCategory === "all"
                      ? "bg-text-primary text-surface font-medium"
                      : "bg-surface-subtle text-text-secondary hover:text-text-primary border border-border-hairline"
                  }`}
                >
                  All ({allPlatformsList.length})
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveCatalogCategory(c.id)}
                    className={`px-3 min-h-[40px] text-xs rounded-lg font-mono transition-colors ${
                      activeCatalogCategory === c.id
                        ? "bg-text-primary text-surface font-medium"
                        : "bg-surface-subtle text-text-secondary hover:text-text-primary border border-border-hairline"
                    }`}
                  >
                    {c.label} ({c.platforms.length})
                  </button>
                ))}
              </div>

              {/* Search filter input */}
              <div className="relative shrink-0 sm:w-56">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Filter by name or domain..."
                  className="w-full bg-surface-subtle border border-border-hairline rounded-lg pl-8 pr-3 py-1 text-xs font-mono text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:ring-1 focus:ring-text-primary/20"
                />
              </div>
            </div>

            {/* Platform Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredPlatforms.map((plat) => (
                <div
                  key={plat.id}
                  className="p-3 rounded-xl bg-surface-subtle/40 border border-border-hairline flex flex-col gap-2 hover:border-text-primary/20 transition-all group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-text-primary group-hover:text-signal-orange transition-colors">
                        {plat.name}
                      </h4>
                      <p className="text-[10px] font-mono text-text-secondary truncate max-w-[180px]">
                        {plat.domains[0]}
                      </p>
                    </div>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-surface border border-border-hairline text-text-secondary">
                      {plat.recommended_engine.split(" / ")[0]}
                    </span>
                  </div>

                  {/* Formats */}
                  <div className="flex flex-wrap gap-1 mt-auto pt-1">
                    {plat.supported_outputs.map((fmt) => (
                      <span
                        key={fmt}
                        className="text-[9px] font-mono uppercase px-1.5 py-0.2 rounded bg-surface text-text-secondary border border-border-hairline"
                      >
                        {fmt}
                      </span>
                    ))}
                    <span className="text-[10px] text-text-secondary truncate ml-auto">
                      {plat.supported_content[0]}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {filteredPlatforms.length === 0 && (
              <p className="text-xs font-mono text-text-secondary text-center py-6">
                No platform matches &quot;{catalogSearch}&quot;.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
