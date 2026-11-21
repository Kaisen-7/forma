"use client";

import { useMemo, useState } from "react";
import { ArrowDown, Check, Clipboard, Link as LinkIcon, Loader2, Search, Sparkles, X } from "lucide-react";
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

  // Determine whether input looks like search keywords rather than a direct URL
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
      // Fallback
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
    <div className="w-full flex flex-col gap-1.5">
      {/* Primary Dock */}
      <div className="w-full bg-surface rounded-xl p-1.5 border border-border-hairline shadow-sm flex items-center gap-2 transition-all focus-within:ring-1 focus-within:ring-text-primary/20">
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
          placeholder="Paste media link or type keyword to search YouTube (e.g. evaluasi hindia)..."
          className="w-full bg-transparent font-mono text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none py-1.5 px-1 truncate"
        />

        {/* Inline Detected Platform Pill */}
        {detectedPlatform && (
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-accent-primary/10 border border-accent-primary/20 text-accent-primary shrink-0 animate-in fade-in zoom-in-95 duration-150">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-primary animate-pulse" />
            <span className="text-xs font-semibold tracking-tight">
              {detectedPlatform.name}
            </span>
            <span className="text-[10px] text-text-secondary font-mono opacity-80 border-l border-border-hairline pl-1.5">
              {detectedPlatform.recommended_engine.split(" / ")[0]}
            </span>
          </div>
        )}

        {/* Inline Search Query Pill */}
        {isSearchQuery && (
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-signal-orange/10 border border-signal-orange/20 text-signal-orange shrink-0 animate-in fade-in zoom-in-95 duration-150">
            <span className="w-1.5 h-1.5 rounded-full bg-signal-orange animate-pulse" />
            <span className="text-xs font-semibold tracking-tight">
              YouTube Search
            </span>
            <span className="text-[10px] text-text-secondary font-mono opacity-80 border-l border-border-hairline pl-1.5">
              yt-dlp
            </span>
          </div>
        )}

        {/* Inline Quick Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {url ? (
            <button
              onClick={() => onUrlChange("")}
              className="p-2 text-text-secondary hover:text-text-primary hover:bg-surface-elevated rounded-lg transition-colors"
              title="Clear input"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handlePaste}
              className="px-2.5 py-1.5 text-xs font-mono font-medium text-text-secondary hover:text-text-primary hover:bg-surface-elevated rounded-lg transition-colors flex items-center gap-1.5"
            >
              {copiedFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5 text-accent-primary" />
                  <span>Pasted</span>
                </>
              ) : (
                <>
                  <Clipboard className="w-3.5 h-3.5" />
                  <span>Paste</span>
                </>
              )}
            </button>
          )}

          {/* Submit Action */}
          <button
            onClick={handleAction}
            disabled={isLoading || isSearching || !url.trim()}
            className="px-3.5 py-2 bg-text-primary text-surface font-medium text-xs rounded-lg hover:bg-text-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-1.5 shrink-0"
          >
            {isLoading || isSearching ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{isSearching ? "Searching..." : "Inspecting..."}</span>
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

      {/* Mobile-only platform or search badge */}
      {detectedPlatform && (
        <div className="sm:hidden flex items-center justify-between px-2 text-[11px] text-text-secondary">
          <span className="flex items-center gap-1.5 text-accent-primary font-medium">
            <Sparkles className="w-3 h-3" />
            Detected: {detectedPlatform.name}
          </span>
          <span className="font-mono text-[10px] opacity-75">
            Engine: {detectedPlatform.recommended_engine}
          </span>
        </div>
      )}

      {isSearchQuery && (
        <div className="sm:hidden flex items-center justify-between px-2 text-[11px] text-text-secondary">
          <span className="flex items-center gap-1.5 text-signal-orange font-medium">
            <Search className="w-3 h-3" />
            YouTube Search Mode
          </span>
          <span className="font-mono text-[10px] opacity-75">Engine: yt-dlp</span>
        </div>
      )}
    </div>
  );
}
