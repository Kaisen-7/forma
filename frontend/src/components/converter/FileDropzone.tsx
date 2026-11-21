"use client";

import { useRef, useState } from "react";
import { ArrowUp } from "lucide-react";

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
      // Reset input value so same files can be re-selected if needed
      e.target.value = "";
    }
  };

  return (
    <section className="w-full mb-8">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`group relative w-full rounded-xl bg-surface border border-dashed p-8 transition-all duration-150 cursor-pointer shadow-sm hover:shadow-md bg-dot-grid active:scale-[0.998] ${
          isDragOver
            ? "border-signal-orange bg-surface-subtle"
            : "border-border-hairline hover:border-text-secondary/50"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          onChange={handleInputChange}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center text-center gap-3 py-4 pointer-events-none">
          {/* Mechanical Upload Glyph */}
          <div className="w-12 h-12 rounded-full bg-surface-subtle border border-border-hairline flex items-center justify-center text-text-primary transition-transform duration-200 group-hover:-translate-y-0.5 shadow-[0_1px_0_0_rgba(18,18,17,0.06)]">
            <ArrowUp className="w-5 h-5 text-signal-orange" />
          </div>

          <div className="flex flex-col gap-1">
            <span className="font-semibold text-base text-text-primary">
              Drop files here or click to browse
            </span>
            <span className="text-xs text-text-secondary">
              Drag and drop multiple files to batch convert in parallel
            </span>
          </div>

          {/* Spec Capability Badges */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2 max-w-[680px]">
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              PNG / JPG / WEBP / AVIF / SVG / PSD
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              MP4 / MKV / MOV / WEBM
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              MP3 / WAV / FLAC / AAC / OGG
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              PDF / DOCX / ODT / RTF / TXT
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              XLSX / CSV / JSON / YAML / TOML
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              EPUB / MOBI / AZW3
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              TTF / OTF / WOFF2
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              OBJ / STL / GLB / FBX
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-surface-subtle border border-border-hairline text-text-secondary">
              ZIP / 7Z / TAR.GZ
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
