import { NextResponse } from "next/server";
import { potKeyValid } from "@/lib/pot";
import { getVideoInfo, parseVideoId } from "@/lib/youtube";

export const runtime = "nodejs";
export const maxDuration = 300;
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
  const itag = Number(body?.itag);
  if (!videoId || !itag) {
    return NextResponse.json(
      { error: "url and itag are required" },
      { status: 400 },
    );
  }
  try {
    const info = await getVideoInfo(videoId);
    const format = [
      ...(info.streaming_data?.formats ?? []),
      ...(info.streaming_data?.adaptive_formats ?? []),
    ].find((f) => f.itag === itag);
    if (!format) {
      return NextResponse.json({ error: "itag not available" }, { status: 404 });
    }
    const stream = await info.download({ itag });
    return new Response(stream as unknown as BodyInit, {
      headers: {
        "Content-Type": format.mime_type.split(";")[0],
        "X-Title": encodeURIComponent(info.basic_info.title ?? videoId),
        ...(format.content_length
          ? { "Content-Length": String(format.content_length) }
          : {}),
      },
    });
  } catch (error) {
    console.error("YouTube download failed:", error);
    return NextResponse.json({ error: "download failed" }, { status: 502 });
  }
}
