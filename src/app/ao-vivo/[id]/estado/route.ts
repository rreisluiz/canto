import { NextResponse } from "next/server";
import { z } from "zod";
import { loadTaps } from "@/lib/queries/live";

// What the live screens ask every few seconds: what was tapped, and the
// server's clock, so every screen counts the same time. RLS decides who reads.
export async function GET(_request: Request, { params }: RouteContext<"/ao-vivo/[id]/estado">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new NextResponse(null, { status: 404 });
  const taps = await loadTaps(id);
  return NextResponse.json(
    { now: Date.now(), taps },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
