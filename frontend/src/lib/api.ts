import { ProbeData, SearchResponse } from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

export interface FileDownloadResult {
  blob: Blob;
  filename: string;
  sizeBytes: number;
}

function extractFilenameFromDisposition(
  disposition: string | null,
  fallback: string
): string {
  if (!disposition) return fallback;

  const utf8Match = disposition.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }

  const quotedMatch = disposition.match(/filename="([^"]+)"/i);
  if (quotedMatch?.[1]) {
    return quotedMatch[1].trim();
  }

  const plainMatch = disposition.match(/filename=([^;\n]+)/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }

  return fallback;
}

async function parseErrorDetail(res: Response, fallback: string): Promise<string> {
  const text = await res.text().catch(() => "");
  if (text) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.detail === "string") {
        return parsed.detail;
      }
    } catch {
      // Plain text error (e.g. proxy 413)
      if (res.status === 413) {
        return "File melebihi batas maksimal 4 MB (Vercel Lite) / Payload too large.";
      }
      return text.slice(0, 240);
    }
  }
  return `${fallback} (HTTP ${res.status})`;
}

export function triggerBrowserDownload(blob: Blob, filename: string): string {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    window.open(objectUrl, "_blank");
  }
  return objectUrl;
}

export async function searchYouTube(
  query: string,
  limit: number = 10
): Promise<SearchResponse> {
  const params = new URLSearchParams({
    query: query.trim(),
    limit: String(limit),
  });

  const res = await fetch(`${API_BASE}/download/search?${params.toString()}`);
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res, "Search failed"));
  }

  return res.json();
}

export async function probeMedia(url: string): Promise<ProbeData> {
  const res = await fetch(`${API_BASE}/download/probe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorDetail(res, "Probe failed"));
  }

  return res.json();
}

export async function downloadMediaFile(
  url: string,
  mode: "video_mp4" | "audio_mp3" = "video_mp4",
  quality: string = "1080p",
  audioBitrate: string = "320k"
): Promise<FileDownloadResult> {
  const res = await fetch(`${API_BASE}/download/file`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url,
      mode,
      quality,
      audio_bitrate: audioBitrate,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorDetail(res, "Download failed"));
  }

  const blob = await res.blob();
  const fallbackExt = mode === "audio_mp3" ? "mp3" : "mp4";
  const filename = extractFilenameFromDisposition(
    res.headers.get("Content-Disposition"),
    `forma_media.${fallbackExt}`
  );

  return {
    blob,
    filename,
    sizeBytes: blob.size,
  };
}

export async function convertFile(
  file: File,
  targetFormat: string,
  options?: Record<string, unknown>
): Promise<FileDownloadResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("target_format", targetFormat);
  if (options) {
    formData.append("options", JSON.stringify(options));
  }

  const res = await fetch(`${API_BASE}/convert`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await parseErrorDetail(res, "Conversion failed"));
  }

  const blob = await res.blob();
  const stem = file.name.toLowerCase().endsWith(".tar.gz")
    ? file.name.slice(0, -7)
    : file.name.replace(/\.[^.]+$/, "");
  const fallbackName = `${stem || "converted"}.${targetFormat}`;
  const filename = extractFilenameFromDisposition(
    res.headers.get("Content-Disposition"),
    fallbackName
  );

  return {
    blob,
    filename,
    sizeBytes: blob.size,
  };
}
