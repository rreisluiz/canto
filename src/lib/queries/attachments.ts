import type { AttachmentView } from "@/lib/domain/attachments";

/** The columns an attachment embed selects (`files:attachments(…)`). */
export const ATTACHMENT_COLUMNS =
  "id, kind, label, url, mime_type, size_bytes, visibility, created_by, created_at" as const;

type AttachmentRow = {
  id: string;
  kind: "file" | "link";
  label: string;
  url: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  visibility: "public" | "members" | "team" | "ministry";
  created_by: string | null;
  created_at: string;
};

/** Rows (RLS: only those I see) as the screens show them, oldest first. */
export function toAttachmentViews(rows: readonly AttachmentRow[] | null | undefined): AttachmentView[] {
  return [...(rows ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((row) => ({
      id: row.id,
      kind: row.kind,
      label: row.label,
      url: row.url,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      visibility: row.visibility === "ministry" ? "team" : row.visibility,
      createdBy: row.created_by,
    }));
}
