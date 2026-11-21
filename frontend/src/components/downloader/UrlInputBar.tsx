"use client";

import { useMemo, useState } from "react";
import { ArrowDown, Check, Clipboard, Globe2, Link as LinkIcon, Loader2, Sparkles, X } from "lucide-react";
import { detectPlatform } from "@/lib/platforms";

interface UrlInputBarProps {
  url: string;
  onUrlChange: (url: string) => void;
  onFetch: () => void;
  isLoading: boolean;
}

export function UrlInputBar({
  url,
  onUrlChange,
  onFetch,
  isLoading,
}: UrlInputBarProps) {
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  // Real-time platform auto-detection
  const detectedPlatform = useMemo(() => {
    return detectPlatform(url);
  }, [url]);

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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !isLoading && url.trim()) {
      onFetch();
    }
  };

  return (
    <div className="w-full flex flex-col gap-1.5">
      {/* Primary Dock */}
      <div className="w-full bg-surface rounded-xl p-1.5 border border-border-hairline shadow-sm flex items-center gap-2 transition-all focus-within:ring-1 focus-within:ring-text-primary/20">
        {/* Leading Icon */}
        <div className="pl-2 flex items-center justify-center text-text-secondary shrink-0">
          <LinkIcon className="w-4 h-4" />
        </div>

        {/* Input */}
        <input
          type="url"
          value={url}
          onChange={(e) => onUrlChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Paste video, track, or post URL here..."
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
            onClick={onFetch}
            disabled={isLoading || !url.trim()}
            className="px-3.5 py-2 bg-text-primary text-surface font-medium text-xs rounded-lg hover:bg-text-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-1.5 shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Inspecting...</span>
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

      {/* Mobile-only platform badge */}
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
    </div>
  );
}
