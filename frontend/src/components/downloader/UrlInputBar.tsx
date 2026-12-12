"use client";

import { useMemo, useState } from "react";
import { ArrowDown, Check, Clipboard, Link as LinkIcon, Loader2, Search, X } from "lucide-react";
import { detectPlatform } from "@/lib/platforms";

interface UrlInputBarProps {
  url: string;
  onUrlChange: (url: string) => void;
  onFetch: () => void;
  onSearch?: (query: string) => void;
  isLoading: boolean;
  isSearching?: boolean;
}

export function UrlInputBar({
  url,
  onUrlChange,
  onFetch,
  onSearch,
  isLoading,
  isSearching,
}: UrlInputBarProps) {
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  // Real-time platform auto-detection
  const detectedPlatform = useMemo(() => {
    return detectPlatform(url);
  }, [url]);

  // Determine whether input is search query or direct link
  const isSearchQuery = useMemo(() => {
    const clean = url.trim();
    if (!clean) return false;
    if (detectedPlatform) return false;
    if (clean.startsWith("http://") || clean.startsWith("https://")) return false;
    if (clean.includes(" ") || !clean.includes(".")) return true;
    return false;
  }, [url, detectedPlatform]);

  const handlePaste = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          onUrlChange(text.trim());
          setCopiedFeedback(true);
          setTimeout(() => setCopiedFeedback(false), 1200);
        }
      }
    } catch {
      // Clipboard fallback
    }
  };

  const handleAction = () => {
    if (!url.trim()) return;
    if (isSearchQuery && onSearch) {
      onSearch(url.trim());
    } else {
      onFetch();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !isLoading && !isSearching && url.trim()) {
      handleAction();
    }
  };

  return (
    <div className="w-full flex flex-col gap-2">
      {/* Primary Input Dock */}
      <div className="w-full bg-surface rounded-2xl p-2 border border-border-hairline shadow-xs flex items-center gap-2 transition-all focus-within:ring-2 focus-within:ring-text-primary/10">
        {/* Leading Icon */}
        <div className="pl-2 flex items-center justify-center text-text-secondary shrink-0">
          {isSearchQuery ? (
            <Search className="w-4 h-4 text-signal-orange" />
          ) : (
            <LinkIcon className="w-4 h-4" />
          )}
        </div>

        {/* Input */}
        <input
          type="text"
          value={url}
          onChange={(e) => onUrlChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Paste link or search YouTube..."
          className="flex-1 min-w-0 bg-transparent font-mono text-base sm:text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none py-2.5 px-1"
        />

        {/* Inline Detected Platform Pill */}
        {detectedPlatform && (
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-subtle border border-border-hairline text-text-primary shrink-0 text-xs font-medium">
            <span>{detectedPlatform.name}</span>
            <span className="text-[10px] text-text-secondary font-mono border-l border-border-hairline pl-1.5">
              {detectedPlatform.recommended_engine.split(" / ")[0]}
            </span>
          </div>
        )}

        {/* Inline Search Indicator Pill */}
        {isSearchQuery && (
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-signal-orange/10 border border-signal-orange/20 text-signal-orange shrink-0 text-xs font-medium">
            <span>YouTube Search</span>
          </div>
        )}

        {/* Inline Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {url ? (
            <button
              onClick={() => onUrlChange("")}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-elevated rounded-lg transition-colors"
              title="Clear input" aria-label="Clear input"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handlePaste} aria-label="Paste from clipboard"
              className="min-h-[44px] px-2.5 text-xs font-mono font-medium text-text-secondary hover:text-text-primary hover:bg-surface-elevated rounded-lg transition-colors flex items-center gap-1.5"
            >
              {copiedFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5 text-accent-primary" />
                  <span className="hidden sm:inline">Pasted</span>
                </>
              ) : (
                <>
                  <Clipboard className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Paste</span>
                </>
              )}
            </button>
          )}

          {/* Submit Button */}
          <button
            onClick={handleAction}
            disabled={isLoading || isSearching || !url.trim()}
            className="min-h-[44px] px-4 bg-text-primary text-surface font-medium text-xs rounded-xl hover:bg-text-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-1.5 shrink-0 shadow-xs"
          >
            {isLoading || isSearching ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{isSearching ? "Searching..." : "Loading..."}</span>
              </>
            ) : isSearchQuery ? (
              <>
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
              </>
            ) : (
              <>
                <span>Inspect</span>
                <ArrowDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile-only detected platform badge */}
      {detectedPlatform && (
        <div className="sm:hidden flex items-center justify-between px-2 text-[11px] text-text-secondary">
          <span className="text-text-primary font-medium">
            Platform: {detectedPlatform.name}
          </span>
          <span className="font-mono text-[10px] opacity-75">
            Engine: {detectedPlatform.recommended_engine}
          </span>
        </div>
      )}

      {isSearchQuery && (
        <div className="sm:hidden flex items-center justify-between px-2 text-[11px] text-signal-orange">
          <span className="font-medium">Searching YouTube</span>
          <span className="font-mono text-[10px] opacity-75">via yt-dlp</span>
        </div>
      )}
    </div>
  );
}
