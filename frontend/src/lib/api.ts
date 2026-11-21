import { JobResponse, ProbeData, SearchResponse } from "@/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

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
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Search failed with status ${res.status}`);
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
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Probe failed with status ${res.status}`);
  }

  return res.json();
}

export async function startDownload(
  url: string,
  mode: string = "video_mp4",
  quality: string = "1080p",
  audioBitrate: string = "320k"
): Promise<{ job_id: string; status: string }> {
  const res = await fetch(`${API_BASE}/download/start`, {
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
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Download start failed with status ${res.status}`);
  }

  return res.json();
}

export async function startConversion(
  file: File,
  targetFormat: string,
  options?: Record<string, any>
): Promise<{ job_id: string; original_filename: string; target_format: string; status: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("target_format", targetFormat);
  if (options) {
    formData.append("options", JSON.stringify(options));
  }

  const res = await fetch(`${API_BASE}/convert/start`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Conversion start failed with status ${res.status}`);
  }

  return res.json();
}

export async function getJobStatus(jobId: string): Promise<JobResponse> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Job query failed with status ${res.status}`);
  }

  return res.json();
}

export async function cancelJob(jobId: string): Promise<void> {
  await fetch(`${API_BASE}/jobs/${jobId}`, {
    method: "DELETE",
  });
}

export function getFileDownloadUrl(jobId: string): string {
  return `${API_BASE}/files/${jobId}`;
}
