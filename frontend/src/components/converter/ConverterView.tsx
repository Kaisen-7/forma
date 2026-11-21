"use client";

import { useEffect, useRef, useState } from "react";
import { cancelJob, getFileDownloadUrl, getJobStatus, startConversion } from "@/lib/api";
import {
  getAvailableTargetsForFile,
  normalizeExtension,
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
  const pollingIntervals = useRef<Record<string, NodeJS.Timeout>>({});

  // Sync active queue count with header badge
  useEffect(() => {
    const activeCount = queue.filter(
      (item) => item.status === "uploading" || item.status === "processing" || item.status === "pending"
    ).length;
    if (onQueueUpdate) {
      onQueueUpdate(activeCount);
    }
  }, [queue, onQueueUpdate]);

  // Clean up polling intervals on unmount
  useEffect(() => {
    const intervals = pollingIntervals.current;
    return () => {
      Object.values(intervals).forEach(clearInterval);
    };
  }, []);

  const handleFilesSelected = (selectedFiles: FileList | File[]) => {
    const filesArray = Array.from(selectedFiles);
    const newItems: ConversionQueueItem[] = filesArray.map((file) => {
      const parts = file.name.split(".");
      const ext = normalizeExtension(parts.pop() || "");
      const available = getAvailableTargetsForFile(file.name);
      const defaultTarget = available[0] || "pdf";

      return {
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        originalName: file.name,
        sizeBytes: file.size,
        sourceExt: ext,
        targetFormat: defaultTarget,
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

  const handleRemoveItem = async (id: string) => {
    const item = queue.find((i) => i.id === id);
    if (item?.jobId) {
      try {
        await cancelJob(item.jobId);
      } catch {}
    }

    if (pollingIntervals.current[id]) {
      clearInterval(pollingIntervals.current[id]);
      delete pollingIntervals.current[id];
    }

    setQueue((prev) => prev.filter((i) => i.id !== id));
  };

  const handleClearAll = () => {
    Object.values(pollingIntervals.current).forEach(clearInterval);
    pollingIntervals.current = {};
    setQueue([]);
  };

  const pollItemStatus = (itemId: string, jobId: string) => {
    pollingIntervals.current[itemId] = setInterval(async () => {
      try {
        const job = await getJobStatus(jobId);

        setQueue((prev) =>
          prev.map((item) => {
            if (item.id !== itemId) return item;

            if (job.status === "completed") {
              if (pollingIntervals.current[itemId]) {
                clearInterval(pollingIntervals.current[itemId]);
                delete pollingIntervals.current[itemId];
              }
              return {
                ...item,
                status: "completed",
                progress: 100,
                statusText: "Done",
                downloadUrl: getFileDownloadUrl(jobId),
              };
            }

            if (job.status === "failed") {
              if (pollingIntervals.current[itemId]) {
                clearInterval(pollingIntervals.current[itemId]);
                delete pollingIntervals.current[itemId];
              }
              return {
                ...item,
                status: "failed",
                progress: 0,
                statusText: "Failed",
                error: job.error || "Conversion failed.",
              };
            }

            return {
              ...item,
              status: "processing",
              progress: job.progress,
              statusText: job.message || "Processing...",
            };
          })
        );
      } catch (err: any) {
        if (pollingIntervals.current[itemId]) {
          clearInterval(pollingIntervals.current[itemId]);
          delete pollingIntervals.current[itemId];
        }
        setQueue((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  status: "failed",
                  error: err.message || "Network polling error",
                }
              : item
          )
        );
      }
    }, 1000);
  };

  const convertSingleItem = async (item: ConversionQueueItem) => {
    setQueue((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? { ...i, status: "uploading", progress: 10, statusText: "Uploading..." }
          : i
      )
    );

    try {
      const res = await startConversion(item.file, item.targetFormat);
      setQueue((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? {
                ...i,
                jobId: res.job_id,
                status: "processing",
                progress: 15,
                statusText: "Queued...",
              }
            : i
        )
      );

      pollItemStatus(item.id, res.job_id);
    } catch (err: any) {
      setQueue((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? {
                ...i,
                status: "failed",
                error: err.message || "Upload failed",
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
    // Launch all pending conversions in parallel
    await Promise.allSettled(pendingItems.map((item) => convertSingleItem(item)));
    setIsConvertingAll(false);
  };

  const handleDownload = (itemId: string) => {
    const item = queue.find((i) => i.id === itemId);
    if (!item?.downloadUrl && !item?.jobId) return;

    const url = item.downloadUrl || getFileDownloadUrl(item.jobId!);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${item.originalName.split(".")[0]}.${item.targetFormat}`;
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
          <span>Engine Ready // Node 01</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-text-primary tracking-tight">
          Convert any file format.
        </h1>
        <p className="font-mono text-xs text-text-secondary tracking-normal">
          VIDEO · AUDIO · IMAGE · DOCUMENT · ARCHIVE — MAX 500 MB
        </p>
      </section>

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
          <span>ENGINE: FFmpeg V7.0 + LibreOffice + Pillow · PARALLEL WORKERS: 2</span>
        </div>
        <div className="flex items-center gap-1">
          <span>PIPELINE BUFFER:</span>
          <span className="text-text-primary font-medium">Auto-purge 30m</span>
        </div>
      </section>
    </div>
  );
}
