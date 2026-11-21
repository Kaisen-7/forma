"use client";

import { useState } from "react";
import { ArrowDown, Clipboard, Link as LinkIcon, Loader2, X } from "lucide-react";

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

      {/* Inline Quick Actions */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={handlePaste}
          title="Paste from clipboard"
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-subtle border border-border-hairline text-text-primary font-mono text-xs hover:bg-surface-container active:translate-y-[1px] transition-all"
        >
          <Clipboard className="w-3.5 h-3.5 text-text-secondary" />
          <span>{copiedFeedback ? "Pasted" : "Paste"}</span>
          <kbd className="px-1 py-0.5 rounded bg-surface text-text-secondary text-[10px] font-mono leading-none border border-border-hairline/80">
            ⌘V
          </kbd>
        </button>

        {url && (
          <button
            type="button"
            onClick={() => onUrlChange("")}
            title="Clear input"
            className="w-7 h-7 rounded flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Signal Action Trigger */}
      <button
        type="button"
        onClick={onFetch}
        disabled={isLoading || !url.trim()}
        className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-signal-orange text-white font-medium text-sm hover:opacity-95 transition-all active:translate-y-[1px] shadow-sm disabled:opacity-50 disabled:pointer-events-none shrink-0"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Parsing</span>
          </>
        ) : (
          <>
            <span>Fetch</span>
            <ArrowDown className="w-4 h-4" />
          </>
        )}
      </button>
    </div>
  );
}
