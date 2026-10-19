import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// People's photos (`people.photo_path` = "<person id>/<photo id>"), for
// members only: the "fotos" bucket is private and its policy lets members
// read it (anyone else gets 404, also visitors of public pages). A new photo
// gets a new address, so the browser keeps each one for a year and asks
// only once; "private" keeps shared caches from storing it.
// The session cookie (createClient) makes it run on every request.
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/fotos/[personId]/[photoId]">,
) {
  const { personId, photoId } = await params;
  if (!z.uuid().safeParse(personId).success || !z.uuid().safeParse(photoId).success) {
    return new NextResponse(null, { status: 404 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("fotos").download(`${personId}/${photoId}`);
  if (error || !data) return new NextResponse(null, { status: 404 });

  return new NextResponse(data, {
    headers: {
      "Content-Type": data.type || "image/webp",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
