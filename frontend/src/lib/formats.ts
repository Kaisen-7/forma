import fileTypesData from "./file_types.json";

export interface FormatMeta {
  ext: string;
  name: string;
  category: string;
  categoryLabel: string;
  subcategory?: string;
  mime: string;
  mime_types: string[];
  recommended_engine: string[];
}

// Build format lookup index from file_types.json
const FORMAT_MAP = new Map<string, FormatMeta>();
const CATEGORY_LABELS = new Map<string, string>();
const CATEGORY_ENGINES = new Map<string, string[]>();

for (const cat of fileTypesData.categories) {
  CATEGORY_LABELS.set(cat.id, cat.label);
  CATEGORY_ENGINES.set(cat.id, cat.recommended_engine);

  for (const fmt of cat.formats) {
    const meta: FormatMeta = {
      ext: fmt.ext.toLowerCase(),
      name: fmt.name,
      category: cat.id,
      categoryLabel: cat.label,
      subcategory: fmt.subcategory,
      mime: fmt.mime,
      mime_types: fmt.mime_types || [fmt.mime],
      recommended_engine: cat.recommended_engine,
    };

    FORMAT_MAP.set(fmt.ext.toLowerCase(), meta);
    if (fmt.extensions) {
      for (const extAlias of fmt.extensions) {
        const clean = extAlias.toLowerCase().replace(/^\./, "");
        FORMAT_MAP.set(clean, meta);
      }
    }
  }
}

export const COMPATIBILITY_MAP: Record<string, string[]> = {
  image: ["webp", "png", "jpg", "avif", "ico", "pdf", "bmp", "tiff", "gif", "svg"],
  document: ["pdf", "docx", "odt", "rtf", "html", "md", "txt"],
  spreadsheet_data: ["xlsx", "csv", "pdf", "ods", "tsv", "json", "yaml", "toml"],
  presentation: ["pdf", "pptx", "odp", "html"],
  audio: ["mp3", "wav", "flac", "aac", "ogg", "m4a", "opus", "aiff"],
  video: ["mp4", "webm", "mkv", "mov", "avi", "gif", "mp3", "wav", "flac"],
  archive: ["zip", "7z", "tar.gz", "tar"],
  ebook: ["epub", "mobi", "pdf", "azw3", "txt"],
  font: ["woff2", "woff", "ttf", "otf", "eot"],
  "3d_cad": ["obj", "stl", "gltf", "glb", "dae"],
};

export const SPREADSHEET_EXTS = new Set(["xlsx", "xls", "ods", "csv", "tsv", "numbers"]);
export const DATA_CONFIG_EXTS = new Set(["json", "yaml", "yml", "sql", "toml", "xml"]);

export function normalizeExtension(ext: string): string {
  const clean = ext.toLowerCase().replace(/^\./, "");
  if (clean === "jpeg" || clean === "pjpeg") return "jpg";
  if (clean === "yml") return "yaml";
  if (clean === "htm") return "html";
  if (clean === "tgz") return "tar.gz";
  if (clean === "tif") return "tiff";
  if (clean === "aif") return "aiff";
  return clean;
}

export function getFileCategory(filename: string): string {
  const parts = filename.split(".");
  if (parts.length < 2) return "unknown";
  const ext = normalizeExtension(parts.pop() || "");

  const meta = FORMAT_MAP.get(ext);
  if (meta) {
    return meta.category;
  }
  return "unknown";
}

export function getFormatInfo(filenameOrExt: string): FormatMeta | undefined {
  const parts = filenameOrExt.split(".");
  const ext = normalizeExtension(parts.length > 1 ? parts.pop() || "" : filenameOrExt);
  return FORMAT_MAP.get(ext);
}

export function getCategoryLabel(categoryId: string): string {
  return CATEGORY_LABELS.get(categoryId) || categoryId;
}

export function getRecommendedEngine(filenameOrExt: string): string[] {
  const info = getFormatInfo(filenameOrExt);
  return info?.recommended_engine || [];
}

export function getAvailableTargetsForFile(filename: string): string[] {
  const parts = filename.split(".");
  if (parts.length < 2) return [];
  const ext = normalizeExtension(parts.pop() || "");
  const cat = getFileCategory(filename);

  if (cat === "unknown") return [];

  if (cat === "spreadsheet_data") {
    const targets = SPREADSHEET_EXTS.has(ext)
      ? ["xlsx", "csv", "pdf", "ods", "tsv", "json"]
      : ["json", "yaml", "toml", "csv", "txt"];
    return targets.filter((t) => normalizeExtension(t) !== ext);
  }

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
