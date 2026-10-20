import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Opens an attachment (Slice 7): reads its row with the viewer's own
// session (RLS: whoever may see it; a visitor only Público files of public
// items), then a link goes to its address and a file to a signed link
// that lasts 60 seconds. Never a public URL, and no long-lived link in any
// page: each open asks again. 404 for anything else.
export async function GET(_request: NextRequest, { params }: RouteContext<"/anexos/[id]">) {
  const { id } = await params;
  const notFound = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!z.uuid().safeParse(id).success) return notFound();

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("attachments")
    .select("kind, url, storage_path")
    .eq("id", id)
    .maybeSingle();
  if (!row) return notFound();

  let target: string | null = row.kind === "link" ? row.url : null;
  if (row.kind === "file" && row.storage_path) {
    const { data } = await supabase.storage.from("anexos").createSignedUrl(row.storage_path, 60);
    target = data?.signedUrl ?? null;
  }
  if (!target) return notFound();
  const response = NextResponse.redirect(target, 302);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
