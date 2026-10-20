"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CircleAlert, Link2, Paperclip, X } from "lucide-react";
import { AttachmentChips } from "@/components/AttachmentChips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createFileAttachment,
  createLinkAttachment,
  finishFileAttachment,
  removeAttachment,
  type AttachmentParent,
} from "@/lib/actions/attachments";
import {
  defaultLabel,
  formatBytes,
  validateUpload,
  visibilityOptions,
  type AttachmentView,
} from "@/lib/domain/attachments";
import type { VisibilityLevel } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/client";
import { supabaseEnv } from "@/lib/supabase/env";
import { t } from "@/i18n/pt-BR";

const copy = t.attachments;
const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const secondary =
  "h-11 gap-1.5 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";
const labelText = "text-sm leading-5 font-medium";

/**
 * Sends a file straight from the browser to the private bucket, with the
 * person's own session (the storage policy checks the row they just made),
 * reporting progress. Large files never pass through the app's server
 * (Vercel would refuse anything over 4.5 MB).
 */
async function uploadFile(
  path: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void,
): Promise<boolean> {
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return false;
  const { url, publishableKey } = supabaseEnv();
  const key = path.split("/").map(encodeURIComponent).join("/");
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${url}/storage/v1/object/anexos/${key}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", publishableKey);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded * 100) / event.total));
    };
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });
}

/**
 * "Anexos" of one parent (Step 7.3): its files and links; for its editors
 * also × Remover (with a question), "Adicionar arquivo" (choose → name,
 * defaulting to the file's → who sees, never more open than the parent →
 * Enviar, with progress) and "Adicionar link" (name + address). A library
 * song's files are always Membros, and its links stay in the song's own
 * "Links" (`allowLinks` false).
 */
export function AttachmentsPanel({
  parent,
  items,
  parentVisibility,
  editable,
  allowLinks = true,
  hint,
}: {
  parent: AttachmentParent;
  items: readonly AttachmentView[];
  /** The parent's own level (an item's, or the event's): the most open a file may be. */
  parentVisibility: VisibilityLevel;
  editable: boolean;
  allowLinks?: boolean;
  hint?: string;
}) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const levels = parent.kind === "song" ? (["members"] as const) : visibilityOptions(parentVisibility);
  const firstLevel = levels.includes("members") ? "members" : levels[0];
  const [mode, setMode] = useState<"idle" | "file" | "link">("idle");
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [visibility, setVisibility] = useState<"public" | "members" | "team">(firstLevel);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setMode("idle");
    setFile(null);
    setLabel("");
    setUrl("");
    setVisibility(firstLevel);
    setProgress(null);
  };

  function pick(chosen: File | undefined) {
    if (!chosen) return;
    const check = validateUpload(chosen);
    if (!check.ok) {
      setError(check.reason);
      return;
    }
    setError(null);
    setFile(chosen);
    setLabel(defaultLabel(chosen.name));
    setMode("file");
  }

  // No <form>: the panel also sits inside other forms (the song picker).
  function submit() {
    startTransition(async () => {
      setError(null);
      if (mode === "link") {
        const answer = await createLinkAttachment({ parent, label, url, visibility });
        if (answer.status === "error") setError(answer.message);
        else reset();
        return;
      }
      if (!file) return;
      const created = await createFileAttachment({
        parent,
        label,
        visibility,
        file: { name: file.name, size: file.size, type: file.type },
      });
      if (created.status === "error") {
        setError(created.message);
        return;
      }
      setProgress(0);
      const uploaded = await uploadFile(created.path, file, created.contentType, setProgress);
      await finishFileAttachment({ id: created.id, failed: !uploaded });
      if (uploaded) reset();
      else {
        setProgress(null);
        setError(copy.errors.upload);
      }
    });
  }

  if (!editable) {
    return items.length > 0 ? <AttachmentChips items={items} /> : null;
  }

  return (
    <div className="flex flex-col gap-3">
      {hint && <p className="text-sm leading-5 text-stone">{hint}</p>}
      {items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-2">
              <div className="flex items-center gap-1">
                <AttachmentChips items={[item]} className="min-w-0" />
                {item.sizeBytes !== null && (
                  <span className="text-xs text-stone">{formatBytes(item.sizeBytes)}</span>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={copy.removeAttachment(item.label)}
                  onClick={() => setRemoving(item.id)}
                  className="ml-auto size-11 shrink-0 text-stone hover:bg-paper-sunk hover:text-wine"
                >
                  <X aria-hidden />
                </Button>
              </div>
              {removing === item.id && (
                <div className="flex animate-fade-down flex-col gap-2 rounded-[8px] bg-wine-tint px-3 py-3">
                  <p className="text-sm leading-5 font-semibold text-wine">{copy.removeTitle(item.label)}</p>
                  <p className="text-sm leading-5 text-ink">{copy.removeBody}</p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          const answer = await removeAttachment({ id: item.id });
                          if (answer.status === "error") setError(answer.message);
                          setRemoving(null);
                        })
                      }
                      className="h-11 bg-wine text-[15px] text-paper hover:bg-wine/90"
                    >
                      {copy.remove}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setRemoving(null)}
                      className="h-11 text-[15px]"
                    >
                      {copy.keep}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-stone">{copy.empty}</p>
      )}

      <input
        ref={fileInput}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp,.mp3,.m4a,application/pdf,image/*,audio/mpeg,audio/mp4"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {mode === "idle" ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInput.current?.click()}
            className={secondary}
          >
            <Paperclip aria-hidden className="size-4" />
            {copy.addFile}
          </Button>
          {allowLinks && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setError(null);
                setMode("link");
              }}
              className={secondary}
            >
              <Link2 aria-hidden className="size-4" />
              {copy.addLink}
            </Button>
          )}
        </div>
      ) : (
        <div
          role="group"
          aria-label={mode === "file" ? copy.addFile : copy.addLink}
          onKeyDown={(event) => {
            if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
              event.preventDefault();
              submit();
            }
          }}
          className="flex animate-fade-down flex-col gap-3 rounded-[8px] border border-hairline px-3 py-3"
        >
          {mode === "file" && file && (
            <p className="text-sm leading-5 break-all text-stone">
              {file.name} · {formatBytes(file.size)}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-label`} className={labelText}>
              {copy.label}
            </label>
            <Input
              id={`${id}-label`}
              required
              maxLength={120}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="h-11 bg-paper text-[15px]"
            />
          </div>
          {mode === "link" && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-url`} className={labelText}>
                {copy.url}
              </label>
              <Input
                id={`${id}-url`}
                required
                inputMode="url"
                placeholder={copy.urlPlaceholder}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="h-11 bg-paper text-[15px]"
              />
            </div>
          )}
          {levels.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-visibility`} className={labelText}>
                {copy.visibility}
              </label>
              <select
                id={`${id}-visibility`}
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as typeof visibility)}
                className={control}
              >
                {levels.map((level) => (
                  <option key={level} value={level}>
                    {t.visibility[level]}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" disabled={pending} onClick={submit} className="h-11 text-[15px]">
              {progress !== null
                ? copy.uploading(progress)
                : mode === "file"
                  ? copy.upload
                  : copy.save}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={reset}
              className="h-11 text-[15px]"
            >
              {copy.cancel}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
