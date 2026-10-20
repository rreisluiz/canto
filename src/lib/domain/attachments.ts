import { t } from "@/i18n/pt-BR";
import type { SongLink, VisibilityLevel } from "./types";

// Files and links (Slice 7): what may be uploaded, how a link is written,
// where a file goes, who may see it, and in which order a song's
// references show.

/** 10 MB: the bucket's own limit too. Long audio and video stay as links. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** What may be uploaded, by extension, with the type stored for it. */
const UPLOAD_TYPES: Record<string, { mime: string; also: readonly string[] }> = {
  pdf: { mime: "application/pdf", also: [] },
  jpg: { mime: "image/jpeg", also: [] },
  jpeg: { mime: "image/jpeg", also: [] },
  png: { mime: "image/png", also: [] },
  webp: { mime: "image/webp", also: [] },
  mp3: { mime: "audio/mpeg", also: ["audio/mp3"] },
  m4a: { mime: "audio/mp4", also: ["audio/x-m4a", "audio/m4a"] },
};

/** The bucket's allowed types (the migration lists the same). */
export const ALLOWED_MIME_TYPES = [
  ...new Set(Object.values(UPLOAD_TYPES).flatMap((type) => [type.mime, ...type.also])),
];

export type UploadCheck =
  | { ok: true; mimeType: string }
  | { ok: false; reason: string };

/**
 * Whether a file may be uploaded: not empty, at most 10 MB, and a PDF, an
 * image (JPG, PNG, WebP) or audio (MP3, M4A), by its extension and, when
 * the browser says one, its type. The pt-BR reason otherwise.
 */
export function validateUpload(file: { name: string; size: number; type: string }): UploadCheck {
  const { problems } = t.attachments;
  if (file.size <= 0) return { ok: false, reason: problems.empty };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, reason: problems.tooBig };
  const extension = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  const known = UPLOAD_TYPES[extension];
  if (!known) return { ok: false, reason: problems.type };
  // Some browsers send no type (Windows and .m4a); a type that disagrees is refused.
  if (file.type && file.type !== known.mime && !known.also.includes(file.type)) {
    return { ok: false, reason: problems.type };
  }
  return { ok: true, mimeType: file.type || known.mime };
}

/**
 * A link as typed ("cifraclub.com.br/x") as a full address, "https://"
 * added when it has none; null for anything that isn't http or https
 * (`javascript:`, `mailto:`, a file) or isn't an address at all.
 */
export function normalizeUrl(input: string): string | null {
  const text = input.trim();
  if (text === "" || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return url.href;
  } catch {
    return null;
  }
}

/** A file's name as a safe storage key part: no accents, spaces or odd characters ("Cifra Águas.pdf" → "Cifra-Aguas.pdf"). */
export function safeFileName(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/-\./g, ".")
    .replace(/^[-.]+|-+$/g, "");
  return (base || "arquivo").slice(-80);
}

/** The label a new file starts with: its name without the extension. */
export function defaultLabel(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").trim().slice(0, 120) || fileName.slice(0, 120);
}

const RANK: Record<"public" | "members" | "team", number> = { public: 0, members: 1, team: 2 };

/**
 * The visibilities a file may have under a parent seen at `parent` (an
 * item's level, or the event's): never more open than it. On a Ministério
 * event, Membros already means everyone who sees the event (RLS caps a file
 * at its event), so Público isn't offered.
 */
export function visibilityOptions(parent: VisibilityLevel): ("public" | "members" | "team")[] {
  const floor = parent === "ministry" ? RANK.members : RANK[parent];
  return (["public", "members", "team"] as const).filter((level) => RANK[level] >= floor);
}

/** What a file is, for its icon: a PDF, an image, audio, or a link. */
export function attachmentIcon(attachment: { kind: "file" | "link"; mimeType: string | null }):
  | "pdf"
  | "image"
  | "audio"
  | "link" {
  if (attachment.kind === "link") return "link";
  if (attachment.mimeType?.startsWith("audio/")) return "audio";
  if (attachment.mimeType?.startsWith("image/")) return "image";
  return "pdf";
}

/** "820 KB", "2,4 MB" (pt-BR). */
export function formatBytes(bytes: number): string {
  const { sizes } = t.attachments;
  if (bytes <= 0) return sizes.kb("0");
  if (bytes < 1024 * 1024) return sizes.kb(String(Math.max(1, Math.round(bytes / 1024))));
  if (bytes < 1024 * 1024 * 1024) return sizes.mb((bytes / (1024 * 1024)).toFixed(1).replace(".", ","));
  // "1 GB", "1,2 GB": no ",0" for a whole number.
  return sizes.gb(String(Number((bytes / (1024 * 1024 * 1024)).toFixed(1))).replace(".", ","));
}

/** An attachment as the screens show it. */
export type AttachmentView = {
  id: string;
  kind: "file" | "link";
  label: string;
  /** The link's address (links); files open through /anexos/[id]. */
  url: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  visibility: "public" | "members" | "team";
  createdBy: string | null;
};

/** One of a song's references on the day: a file or link, and where it comes from. */
export type SongReference =
  | { source: "day" | "library"; kind: "attachment"; attachment: AttachmentView }
  | { source: "library"; kind: "link"; link: SongLink };

/**
 * A song's references in the order the day shows them: its own files and
 * links for that day first ("Só deste dia"), then the library song's files,
 * then the library song's links ("Do repertório", by reference, never
 * copied). An avulsa has only its own.
 */
export function songReferences(
  dayFiles: readonly AttachmentView[],
  library: { files: readonly AttachmentView[]; links: readonly SongLink[] } | null,
): SongReference[] {
  return [
    ...dayFiles.map((attachment) => ({ source: "day" as const, kind: "attachment" as const, attachment })),
    ...(library?.files ?? []).map((attachment) => ({
      source: "library" as const,
      kind: "attachment" as const,
      attachment,
    })),
    ...(library?.links ?? []).map((link) => ({ source: "library" as const, kind: "link" as const, link })),
  ];
}

/** How full the free 1 GB is: a warning from 80 %, full at 100 %. */
export function storageLevel(usedBytes: number, limitBytes: number): "ok" | "warn" | "full" {
  if (usedBytes >= limitBytes) return "full";
  if (usedBytes >= limitBytes * 0.8) return "warn";
  return "ok";
}

/** Supabase Free's storage: 1 GB. */
export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;
