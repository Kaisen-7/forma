import { NextResponse } from "next/server";
import { mintPoToken, potKeyValid } from "@/lib/pot";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

// bgutil HTTP provider protocol: POST { content_binding } -> { po_token }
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
  if (!contentBinding) {
    return NextResponse.json(
      { error: "content_binding is required" },
      { status: 400 },
    );
  }
  try {
    const poToken = await mintPoToken(contentBinding);
    return NextResponse.json({ po_token: poToken });
  } catch (error) {
    console.error("PO token minting failed:", error);
    return NextResponse.json(
      { error: "could not mint PO token" },
      { status: 502 },
    );
  }
}
