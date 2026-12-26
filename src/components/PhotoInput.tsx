"use client";

import { useId, useRef, useState, useTransition } from "react";
import { Camera, CircleAlert, X } from "lucide-react";
import { PersonAvatar } from "@/components/PersonName";
import { Button } from "@/components/ui/button";
import { removePersonPhoto, setPersonPhoto, type PeopleResult } from "@/lib/actions/people";
import { PHOTO_SIDE, squareCrop } from "@/lib/domain/people";
import { t } from "@/i18n/pt-BR";

const { photo: copy } = t.people;

/** Decodes an image file, turned the way the camera held it (EXIF). */
async function decode(file: File): Promise<{ image: CanvasImageSource; width: number; height: number }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { image: bitmap, width: bitmap.width, height: bitmap.height };
  } catch {
    // Older Safari: an <img> also follows the orientation.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { image: img, width: img.naturalWidth, height: img.naturalHeight };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/**
 * The photo as a small square: the centre of the picture (`squareCrop`),
 * 256 px, WebP (about 20 KB), or JPEG where the browser can't write WebP
 * (older Safari). Nothing big ever leaves the phone.
 */
async function squarePhoto(file: File): Promise<Blob> {
  const { image, width, height } = await decode(file);
  const { x, y, side } = squareCrop(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIDE;
  canvas.height = PHOTO_SIDE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, x, y, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
  if ("close" in image) image.close();

  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await encode("image/webp");
  if (webp?.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("encode");
  return jpeg;
}

/**
 * A person's photo with "Adicionar foto" / "Trocar foto" and "Remover foto"
 * (Meu perfil, and Pessoas for Secretaria and admin). On phones the file
 * picker also offers the camera. The page re-renders with the new photo.
 */
export function PhotoInput({
  personId,
  name,
  photoPath,
  heading = false,
}: {
  personId: string;
  name: string;
  photoPath: string | null;
  /** Writes the name as a title beside the photo (Meu perfil). */
  heading?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<PeopleResult>) =>
    startTransition(async () => {
      setError(null);
      const answer = await action();
      if (answer.status === "error") setError(answer.message);
    });

  const choose = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(copy.errors.notImage);
      return;
    }
    run(async () => {
      let blob: Blob;
      try {
        blob = await squarePhoto(file);
      } catch {
        return { status: "error", message: copy.errors.notImage };
      }
      const form = new FormData();
      form.set("personId", personId);
      form.set("photo", new File([blob], "foto", { type: blob.type }));
      return setPersonPhoto(form);
    });
  };

  return (
    <div className="flex items-center gap-4">
      <PersonAvatar name={name} photoPath={photoPath} size="xl" />
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        {heading && <h2 className="text-section font-extrabold">{name}</h2>}
        <input
          ref={input}
          id={`${id}-file`}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => input.current?.click()}
          >
            <Camera aria-hidden />
            {pending ? copy.sending : photoPath ? copy.change : copy.add}
          </Button>
          {photoPath && !pending && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => run(() => removePersonPhoto({ personId }))}
              className="text-soft hover:text-danger"
            >
              <X aria-hidden />
              {copy.remove}
            </Button>
          )}
        </div>
        <p className="text-xs text-soft">{copy.hint}</p>
        {error && (
          <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
