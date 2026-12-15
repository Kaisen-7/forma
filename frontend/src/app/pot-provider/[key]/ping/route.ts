import { NextResponse } from "next/server";
import { potKeyValid } from "@/lib/pot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!potKeyValid(key)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ version: "2.0.2", server_uptime: process.uptime() });
}
