import { NextResponse } from "next/server";
import { potKeyValid } from "@/lib/pot";
import { getVideoInfo, listFormats, parseVideoId } from "@/lib/youtube";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!potKeyValid(key)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const body = await request.json().catch(() => ({}));
  const videoId = parseVideoId(body?.url ?? "");
  if (!videoId) {
    return NextResponse.json({ error: "invalid YouTube URL" }, { status: 400 });
  }
  try {
    const info = await getVideoInfo(videoId);
    const basic = info.basic_info;
    return NextResponse.json({
      video_id: videoId,
      title: basic.title ?? null,
      uploader: basic.author ?? null,
      duration_seconds: basic.duration ?? null,
      thumbnail_url:
        basic.thumbnail?.[basic.thumbnail.length - 1]?.url ?? null,
      formats: listFormats(info),
      playability_status: info.playability_status?.status ?? null,
      playability_reason: info.playability_status?.reason ?? null,
    });
  } catch (error) {
    console.error("YouTube probe failed:", error);
    return NextResponse.json({ error: "probe failed" }, { status: 502 });
  }
}
