/**
 * YouTube extraction inside the Node service, where the PO token is
 * minted, so token and media requests share one egress IP. The
 * FastAPI backend delegates YouTube probe/download here because
 * YouTube gates formats for datacenter IPs without a PO token, and
 * tokens minted in another function (different IP) are rejected.
 */
import { Innertube } from "youtubei.js";
import { mintPoTokenForVisitor } from "@/lib/pot";

export function parseVideoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1) || null;
    if (u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/live/")) {
      return u.pathname.split("/")[2] || null;
    }
    return u.searchParams.get("v");
  } catch {
    return null;
  }
}

function cookieHeader(): string | undefined {
  const raw = process.env.YTDLP_COOKIES;
  if (!raw) return undefined;
  const pairs: string[] = [];
  for (const line of raw.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const parts = line.split("\t");
    if (parts.length >= 7 && parts[0].includes("youtube")) {
      pairs.push(`${parts[5]}=${parts[6].trim()}`);
    }
  }
  return pairs.length ? pairs.join("; ") : undefined;
}

export async function getVideoInfo(videoId: string) {
  const { poToken, visitorData } = await mintPoTokenForVisitor();
  const innertube = await Innertube.create({
    po_token: poToken,
    visitor_data: visitorData,
    cookie: cookieHeader(),
  });
  return innertube.getBasicInfo(videoId, { client: "ANDROID_VR" });
}

export interface YtFormat {
  itag: number;
  mime_type: string;
  quality_label: string | null;
  height: number | null;
  bitrate: number | null;
  has_audio: boolean;
  has_video: boolean;
  content_length: number | null;
}

export function listFormats(
  info: Awaited<ReturnType<typeof getVideoInfo>>,
): YtFormat[] {
  const adaptive = info.streaming_data?.adaptive_formats ?? [];
  const combined = info.streaming_data?.formats ?? [];
  return [...combined, ...adaptive].map((f) => ({
    itag: f.itag,
    mime_type: f.mime_type,
    quality_label: f.quality_label ?? null,
    height: f.height ?? null,
    bitrate: f.bitrate ?? null,
    has_audio: f.has_audio,
    has_video: f.has_video,
    content_length: f.content_length ?? null,
  }));
}
