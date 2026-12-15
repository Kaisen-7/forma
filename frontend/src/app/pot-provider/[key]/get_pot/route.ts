import { NextResponse } from "next/server";
import { mintPoToken, mintPoTokenForVisitor, potKeyValid } from "@/lib/pot";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

// bgutil HTTP provider protocol: POST { content_binding } -> { poToken }
export async function POST(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!potKeyValid(key)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  let contentBinding = "";
  try {
    const body = await request.json();
    contentBinding = body?.content_binding ?? "";
  } catch {
    // fall through to validation below
  }
  try {
    if (!contentBinding) {
      // Manual injection path (android_vr): token bound to our own
      // visitor data, which the backend passes to yt-dlp as well.
      const { poToken, visitorData } = await mintPoTokenForVisitor();
      return NextResponse.json({ poToken, visitorData });
    }
    const poToken = await mintPoToken(contentBinding);
    return NextResponse.json({ poToken });
  } catch (error) {
    console.error("PO token minting failed:", error);
    return NextResponse.json(
      { error: "could not mint PO token" },
      { status: 502 },
    );
  }
}
