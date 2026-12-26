import "server-only";
import { refresh, updateTag } from "next/cache";
import { PUBLIC_AGENDA_TAG } from "@/lib/queries/tags";

/**
 * How a Server Action ends when what it wrote may be on the public page (an
 * event, its program, its message): besides the person's own pages
 * (`refresh`), it drops the 5-minute cache visitors read from.
 */
export function refreshWithAgenda() {
  updateTag(PUBLIC_AGENDA_TAG);
  refresh();
}
