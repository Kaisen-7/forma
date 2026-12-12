export type MediaType = "video" | "audio" | "photo";

export interface ProbeData {
  platform: string;
  media_type: MediaType;
  title: string;
  uploader: string;
  duration_seconds?: number | null;
  thumbnail_url?: string | null;
  available_qualities: string[];
  item_count: number;
  detected_platform_name?: string | null;
  detected_engine?: string | null;
  supported_outputs?: string[];
}

export interface PlatformInfo {
  id: string;
  name: string;
  category_id: string;
  category_label: string;
  domains: string[];
  url_regex: string;
  supported_content: string[];
  supported_outputs: string[];
  recommended_engine: string;
  default_mode?: "video_mp4" | "audio_mp3" | "photo";
}

export interface PlatformCategory {
  id: string;
  label: string;
  platforms: PlatformInfo[];
}

export interface SearchItem {
  id: string;
  title: string;
  uploader: string;
  duration_seconds?: number | null;
  thumbnail_url?: string | null;
  url: string;
  view_count?: number | null;
}

export interface SearchResponse {
  query: string;
  count: number;
  results: SearchItem[];
}

export interface JobResult {
  filename: string;
  size_bytes: number;
  download_url: string;
  expires_at?: string | null;
}

export interface CompletedJobInfo {
  jobId: string;
  filename: string;
  sizeBytes?: number;
  downloadUrl: string;
  targetUrl?: string;
}

export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface JobResponse {
  job_id: string;
  status: JobStatus;
  progress: number;
  message?: string | null;
  result?: JobResult | null;
  error?: string | null;
}

export type ItemConversionStatus =
  | "pending"
  | "uploading"
  | "queued"
  | "processing"
  | "completed"
  | "failed";

export interface ConversionQueueItem {
  id: string;
  file: File;
  originalName: string;
  sizeBytes: number;
  sourceExt: string;
  targetFormat: string;
  availableTargets: string[];
  jobId?: string;
  status: ItemConversionStatus;
  progress: number;
  statusText: string;
  downloadUrl?: string;
  outputFilename?: string;
  error?: string;
  addedAt: string;
}
