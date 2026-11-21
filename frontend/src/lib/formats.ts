export const VIDEO_EXTS = ["mp4", "mov", "mkv", "webm", "avi", "gif"];
export const AUDIO_EXTS = ["mp3", "wav", "flac", "ogg", "aac", "m4a"];
export const IMAGE_EXTS = ["jpg", "jpeg", "png", "webp", "avif", "heic", "bmp", "tiff", "ico"];
export const DOC_EXTS = ["docx", "xlsx", "pptx", "odt", "rtf", "txt", "md", "html", "pdf"];
export const ARCHIVE_EXTS = ["zip", "rar", "7z", "tar", "gz"];

export const COMPATIBILITY_MAP: Record<string, string[]> = {
  video: ["mp4", "webm", "mkv", "gif", "mp3", "wav"],
  audio: ["mp3", "wav", "flac", "ogg", "m4a"],
  image: ["webp", "png", "jpg", "avif", "ico", "pdf"],
  doc: ["pdf", "docx", "html", "md", "txt"],
  archive: ["zip", "7z", "tar.gz"],
};

export function normalizeExtension(ext: string): string {
  const clean = ext.toLowerCase().replace(/^\./, "");
  if (clean === "jpeg") return "jpg";
  return clean;
}

export function getFileCategory(filename: string): "video" | "audio" | "image" | "doc" | "archive" | "unknown" {
  const parts = filename.split(".");
  if (parts.length < 2) return "unknown";
  const ext = normalizeExtension(parts.pop() || "");

  if (VIDEO_EXTS.includes(ext)) return "video";
  if (AUDIO_EXTS.includes(ext)) return "audio";
  if (IMAGE_EXTS.includes(ext)) return "image";
  if (DOC_EXTS.includes(ext)) return "doc";
  if (ARCHIVE_EXTS.includes(ext)) return "archive";

  return "unknown";
}

export function getAvailableTargetsForFile(filename: string): string[] {
  const parts = filename.split(".");
  if (parts.length < 2) return [];
  const ext = normalizeExtension(parts.pop() || "");
  const cat = getFileCategory(filename);

  if (cat === "unknown") return [];
  const targets = COMPATIBILITY_MAP[cat] || [];
  return targets.filter((t) => normalizeExtension(t) !== ext);
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function formatDuration(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);

  if (hrs > 0) {
    const remMins = mins % 60;
    return `${hrs.toString().padStart(2, "0")}:${remMins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}
