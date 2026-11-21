"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Search,
} from "lucide-react";
import { getFileDownloadUrl, getJobStatus, probeMedia, searchYouTube, startDownload } from "@/lib/api";
import { detectPlatform, getAllCategories, getAllPlatforms } from "@/lib/platforms";
import { ProbeData, SearchItem } from "@/types";
import { FormatConfigStrip } from "./FormatConfigStrip";
import { MediaPreviewCard } from "./MediaPreviewCard";
import { SearchResultsTray } from "./SearchResultsTray";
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

  // Search state
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [activeDownloadingUrl, setActiveDownloadingUrl] = useState<string | null>(null);

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadJobId, setDownloadJobId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStatusMessage, setDownloadStatusMessage] = useState("");

  // Catalog Directory state
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<string>("all");

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const categories = useMemo(() => getAllCategories(), []);
  const allPlatformsList = useMemo(() => getAllPlatforms(), []);

  // Auto-switch mode when user inputs an URL matching specialized platform
  useEffect(() => {
    if (!url.trim()) return;
    const detected = detectPlatform(url);
    if (detected && detected.default_mode) {
      setMode(detected.default_mode);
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
    } catch (err: any) {
      setProbeError(err.message || "Failed to inspect media URL.");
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
    } catch (err: any) {
      setProbeError(err.message || "Failed to search YouTube.");
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleStartDownload = async (
    requestedMode?: "video_mp4" | "audio_mp3" | "photo",
    overrideUrl?: string
  ) => {
    const activeMode = requestedMode || mode;
    const targetUrl = (overrideUrl || url).trim();
    if (!targetUrl) return;

    setIsDownloading(true);
    setDownloadProgress(5);
    setDownloadStatusMessage("Initiating retrieval pipeline...");

    try {
      const { job_id } = await startDownload(
        targetUrl,
        activeMode,
        quality,
        audioBitrate
      );
      setDownloadJobId(job_id);

      // Start polling
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await getJobStatus(job_id);
          setDownloadProgress(status.progress);
          setDownloadStatusMessage(status.message || `Processing... ${status.progress}%`);

          if (status.status === "completed") {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            setIsDownloading(false);
            setActiveDownloadingUrl(null);
            if (status.result?.download_url) {
              const fullUrl = getFileDownloadUrl(status.result.download_url);
              window.open(fullUrl, "_blank");
            }
          } else if (status.status === "failed") {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            setIsDownloading(false);
            setActiveDownloadingUrl(null);
            setProbeError(status.error || "Retrieval job failed.");
          }
        } catch {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setIsDownloading(false);
          setActiveDownloadingUrl(null);
          setProbeError("Failed to poll retrieval status.");
        }
      }, 1000);
    } catch (err: any) {
      setIsDownloading(false);
      setActiveDownloadingUrl(null);
      setProbeError(err.message || "Could not initiate download job.");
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

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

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
    <div className="flex flex-col gap-6 w-full max-w-4xl mx-auto py-2">
      {/* Search & URL Input Dock */}
      <UrlInputBar
        url={url}
        onUrlChange={setUrl}
        onFetch={() => handleFetch()}
        onSearch={handleSearch}
        isLoading={isProbing}
        isSearching={isSearching}
      />

      {/* YouTube Search Results Tray */}
      {searchResults.length > 0 && (
        <SearchResultsTray
          results={searchResults}
          query={activeSearchQuery}
          onDirectDownload={handleDirectDownloadFromSearch}
          onInspect={handleInspectSearchResult}
          onClear={() => setSearchResults([])}
          activeDownloadingUrl={activeDownloadingUrl}
          isDownloading={isDownloading}
          downloadProgress={downloadProgress}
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

      {/* Error Banner */}
      {probeError && (
        <div className="w-full bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-red-600 dark:text-red-400 text-xs font-mono flex items-center justify-between">
          <span>{probeError}</span>
          <button
            onClick={() => setProbeError(null)}
            className="hover:underline font-bold ml-2"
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
          downloadProgress={downloadProgress}
          downloadStatusMessage={downloadStatusMessage}
        />
      )}

      {/* Supported Platforms Directory Reference (Bento / Accordion) */}
      <div className="w-full bg-surface rounded-xl border border-border-hairline p-4 transition-all">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowCatalog((prev) => !prev)}
            className="flex items-center gap-2 text-xs font-mono font-medium text-text-primary hover:text-accent-primary transition-colors"
          >
            {showCatalog ? (
              <ChevronDown className="w-4 h-4 text-accent-primary" />
            ) : (
              <ChevronRight className="w-4 h-4 text-text-secondary" />
            )}
            <span className="uppercase tracking-wider">
              Index of Supported Platforms [{allPlatformsList.length}]
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 font-mono">
              Operational
            </span>
          </button>

          <span className="text-[11px] text-text-secondary font-mono hidden sm:inline">
            5 Categories • Auto-Detect Active
          </span>
        </div>

        {showCatalog && (
          <div className="mt-4 pt-4 border-t border-border-hairline flex flex-col gap-4 animate-in fade-in duration-200">
            {/* Catalog Controls */}
            <div className="flex flex-col sm:flex-row gap-2 justify-between items-stretch sm:items-center">
              {/* Category Pills */}
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setActiveCatalogCategory("all")}
                  className={`px-2.5 py-1 text-xs rounded-md font-mono transition-colors ${
                    activeCatalogCategory === "all"
                      ? "bg-text-primary text-surface font-medium"
                      : "bg-surface-elevated text-text-secondary hover:text-text-primary border border-border-hairline"
                  }`}
                >
                  All ({allPlatformsList.length})
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveCatalogCategory(c.id)}
                    className={`px-2.5 py-1 text-xs rounded-md font-mono transition-colors ${
                      activeCatalogCategory === c.id
                        ? "bg-text-primary text-surface font-medium"
                        : "bg-surface-elevated text-text-secondary hover:text-text-primary border border-border-hairline"
                    }`}
                  >
                    {c.label} ({c.platforms.length})
                  </button>
                ))}
              </div>

              {/* Search filter */}
              <div className="relative shrink-0 sm:w-56">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Filter platform..."
                  className="w-full bg-surface-elevated border border-border-hairline rounded-md pl-8 pr-2 py-1 text-xs font-mono text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-1 focus:ring-text-primary/20"
                />
              </div>
            </div>

            {/* Platforms Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredPlatforms.map((plat) => (
                <div
                  key={plat.id}
                  className="p-2.5 rounded-lg bg-surface-elevated/40 border border-border-hairline flex flex-col gap-2 hover:border-text-primary/20 transition-all group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-text-primary group-hover:text-accent-primary transition-colors">
                        {plat.name}
                      </h4>
                      <p className="text-[10px] font-mono text-text-secondary truncate max-w-[200px]">
                        {plat.domains[0]}
                      </p>
                    </div>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-surface border border-border-hairline text-text-secondary">
                      {plat.recommended_engine.split(" / ")[0]}
                    </span>
                  </div>

                  {/* Badges: formats & content */}
                  <div className="flex flex-wrap gap-1 mt-auto">
                    {plat.supported_outputs.map((fmt) => (
                      <span
                        key={fmt}
                        className="text-[9px] font-mono uppercase px-1 py-0.2 rounded bg-surface text-text-secondary border border-border-hairline"
                      >
                        {fmt}
                      </span>
                    ))}
                    <span className="text-[9px] text-text-secondary truncate ml-auto">
                      {plat.supported_content[0]}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {filteredPlatforms.length === 0 && (
              <p className="text-xs font-mono text-text-secondary text-center py-4">
                No platform matches "{catalogSearch}".
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
