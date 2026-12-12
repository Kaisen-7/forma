"use client";

import { useEffect, useRef, useState } from "react";
import { convertFile, triggerBrowserDownload } from "@/lib/api";
import {
  extractExtension,
  getLiteTargetsForFile,
  LITE_MAX_UPLOAD_BYTES,
  LITE_MAX_UPLOAD_MB,
} from "@/lib/formats";
import { ConversionQueueItem } from "@/types";
import { ConversionQueueList } from "./ConversionQueueList";
import { FileDropzone } from "./FileDropzone";

interface ConverterViewProps {
  onQueueUpdate?: (count: number) => void;
}

export function ConverterView({ onQueueUpdate }: ConverterViewProps) {
  const [queue, setQueue] = useState<ConversionQueueItem[]>([]);
  const [isConvertingAll, setIsConvertingAll] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const blobUrlsRef = useRef<Set<string>>(new Set());

  // Sync active queue count with header badge
  useEffect(() => {
    const activeCount = queue.filter(
      (item) => item.status === "uploading" || item.status === "processing" || item.status === "pending"
    ).length;
    if (onQueueUpdate) {
      onQueueUpdate(activeCount);
    }
  }, [queue, onQueueUpdate]);

  // Clean up blob object URLs on unmount
  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const handleFilesSelected = (selectedFiles: FileList | File[]) => {
    const filesArray = Array.from(selectedFiles);
    setBannerError(null);
    const errors: string[] = [];

    const newItems: ConversionQueueItem[] = filesArray.map((file) => {
      const ext = extractExtension(file.name);
      const available = getLiteTargetsForFile(file.name);

      if (file.size > LITE_MAX_UPLOAD_BYTES) {
        const msg = `${file.name}: melebihi batas ${LITE_MAX_UPLOAD_MB} MB (Vercel Lite) / exceeds ${LITE_MAX_UPLOAD_MB} MB limit.`;
        errors.push(msg);
        return {
          id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          originalName: file.name,
          sizeBytes: file.size,
          sourceExt: ext,
          targetFormat: "",
          availableTargets: available,
          status: "failed",
          progress: 0,
          statusText: "Too Large",
          error: `Max ${LITE_MAX_UPLOAD_MB} MB (Vercel Lite)`,
          addedAt: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
      }

      if (available.length === 0) {
        const msg = `${file.name}: format '.${ext || "unknown"}' tidak didukung di Vercel Lite (gunakan Docker Full).`;
        errors.push(msg);
        return {
          id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          originalName: file.name,
          sizeBytes: file.size,
          sourceExt: ext,
          targetFormat: "",
          availableTargets: [],
          status: "failed",
          progress: 0,
          statusText: "Unsupported",
          error: "Not available in Vercel Lite",
          addedAt: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
      }

      return {
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        originalName: file.name,
        sizeBytes: file.size,
        sourceExt: ext,
        targetFormat: available[0],
        availableTargets: available,
        status: "pending",
        progress: 0,
        statusText: "Ready",
        addedAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
    });

    if (errors.length > 0) {
      setBannerError(errors.join(" "));
    }

    setQueue((prev) => [...prev, ...newItems]);
  };

  const handleTargetFormatChange = (id: string, target: string) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, targetFormat: target } : item))
    );
  };

  const handleSetGlobalTarget = (target: string) => {
    setQueue((prev) =>
      prev.map((item) => {
        if (item.availableTargets.includes(target) && item.status === "pending") {
          return { ...item, targetFormat: target };
        }
        return item;
      })
    );
  };

  const handleRemoveItem = (id: string) => {
    const item = queue.find((i) => i.id === id);
    if (item?.downloadUrl) {
      URL.revokeObjectURL(item.downloadUrl);
      blobUrlsRef.current.delete(item.downloadUrl);
    }
    setQueue((prev) => prev.filter((i) => i.id !== id));
  };

  const handleClearAll = () => {
    queue.forEach((item) => {
      if (item.downloadUrl) {
        URL.revokeObjectURL(item.downloadUrl);
        blobUrlsRef.current.delete(item.downloadUrl);
      }
    });
    setBannerError(null);
    setQueue([]);
  };

  const convertSingleItem = async (item: ConversionQueueItem) => {
    if (item.sizeBytes > LITE_MAX_UPLOAD_BYTES) {
      setQueue((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? {
                ...i,
                status: "failed",
                error: `Melebihi batas ${LITE_MAX_UPLOAD_MB} MB (Vercel Lite)`,
              }
            : i
        )
      );
      return;
    }

    setQueue((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? { ...i, status: "processing", progress: 50, statusText: "Converting..." }
          : i
      )
    );

    try {
      const res = await convertFile(item.file, item.targetFormat);
      const objectUrl = triggerBrowserDownload(res.blob, res.filename);
      blobUrlsRef.current.add(objectUrl);

      setQueue((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? {
                ...i,
                status: "completed",
                progress: 100,
                statusText: "Done",
                downloadUrl: objectUrl,
                outputFilename: res.filename,
              }
            : i
        )
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Conversion failed";
      setBannerError(message);
      setQueue((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? {
                ...i,
                status: "failed",
                progress: 0,
                statusText: "Failed",
                error: message,
              }
            : i
        )
      );
    }
  };

  const handleConvertAll = async () => {
    const pendingItems = queue.filter((i) => i.status === "pending");
    if (pendingItems.length === 0) return;

    setIsConvertingAll(true);
    setBannerError(null);
    // Convert sequentially one by one for synchronous serverless limits
    for (const item of pendingItems) {
      await convertSingleItem(item);
    }
    setIsConvertingAll(false);
  };

  const handleDownload = (itemId: string) => {
    const item = queue.find((i) => i.id === itemId);
    if (!item?.downloadUrl) return;

    const fallbackStem = item.originalName.toLowerCase().endsWith(".tar.gz")
      ? item.originalName.slice(0, -7)
      : item.originalName.replace(/\.[^.]+$/, "");
    const link = document.createElement("a");
    link.href = item.downloadUrl;
    link.download = item.outputFilename || `${fallbackStem}.${item.targetFormat}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col w-full pb-16">
      {/* 1. Header Section */}
      <section className="flex flex-col items-start gap-1 mb-6">
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-signal-orange">
          <span className="w-1.5 h-1.5 rounded-full bg-signal-orange" />
          <span>Vercel Lite Engine // Synchronous</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-text-primary tracking-tight">
          Convert supported file formats.
        </h1>
        <p className="font-mono text-xs text-text-secondary tracking-normal">
          6 LITE CATEGORIES · IMAGE / DATA / ARCHIVE / FONT / AUDIO / VIDEO · MAX 4 MB
        </p>
      </section>

      {/* Validation / Backend Error Banner */}
      {bannerError && (
        <div className="w-full mb-4 bg-red-500/10 border border-red-500/20 rounded-xl p-3.5 text-red-600 dark:text-red-400 text-xs font-mono flex items-center justify-between gap-2">
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="hover:underline font-bold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. File Dropzone */}
      <FileDropzone onFilesSelected={handleFilesSelected} />

      {/* 3. Active Queue Deck */}
      <ConversionQueueList
        queue={queue}
        onTargetFormatChange={handleTargetFormatChange}
        onRemoveItem={handleRemoveItem}
        onDownloadItem={handleDownload}
        onClearAll={handleClearAll}
        onConvertAll={handleConvertAll}
        onSetGlobalTarget={handleSetGlobalTarget}
        isConvertingAll={isConvertingAll}
      />

      {/* 4. Telemetry Diagnostic Strip */}
      <section className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 px-1 font-mono text-xs text-text-secondary">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-technical-green" />
          <span>ENGINE: Pillow + FFmpeg + FontTools · VERCEL LITE (MAX 4 MB)</span>
        </div>
        <div className="flex items-center gap-1">
          <span>FULL DOCS / CAD / 7Z:</span>
          <span className="text-text-primary font-medium">Docker Full Mode</span>
        </div>
      </section>
    </div>
  );
}
