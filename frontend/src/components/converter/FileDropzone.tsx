"use client";

import { useRef, useState } from "react";
import { ArrowUp, Files } from "lucide-react";

interface FileDropzoneProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

export function FileDropzone({ onFilesSelected }: FileDropzoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = "";
    }
  };

  return (
    <section className="w-full mb-6">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`group relative w-full rounded-2xl bg-surface border border-dashed p-6 sm:p-10 transition-all duration-200 cursor-pointer shadow-xs hover:shadow-sm active:scale-[0.998] ${
          isDragOver
            ? "border-signal-orange bg-surface-subtle"
            : "border-border-hairline hover:border-text-secondary/60"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          onChange={handleInputChange}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center text-center gap-3 pointer-events-none">
          {/* Upload Glyph */}
          <div className="w-12 h-12 rounded-2xl bg-surface-subtle border border-border-hairline flex items-center justify-center text-text-primary transition-transform duration-200 group-hover:-translate-y-0.5 shadow-xs">
            <ArrowUp className="w-5 h-5 text-signal-orange" />
          </div>

          <div className="flex flex-col gap-1">
            <span className="font-semibold text-base sm:text-lg text-text-primary tracking-tight">
              Drop files here or click to browse
            </span>
            <span className="text-xs text-text-secondary">
              Upload files for instant synchronous conversion (Vercel Lite)
            </span>
          </div>

          {/* Clean Category Summary Pill Row */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2 max-w-lg">
            {["Images", "Data & Text", "Audio", "Video", "ZIP / TAR", "Fonts"].map((cat) => (
              <span
                key={cat}
                className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-md bg-surface-subtle border border-border-hairline text-text-secondary"
              >
                {cat}
              </span>
            ))}
          </div>

          <span className="text-[11px] font-mono text-text-secondary/70 pt-1">
            Vercel Lite · Max 4 MB per file (Use Docker Full for Docs/Ebooks/CAD/7z)
          </span>
        </div>
      </div>
    </section>
  );
}
