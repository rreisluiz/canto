"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Copy, ImageDown, Send } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/input";
import { onBandButton } from "@/components/kit";
import { drawShareImage } from "@/lib/share-image";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages.share;

/**
 * "Compartilhar": an image with one sentence, WhatsApp, the link. The image
 * is drawn in this browser, so nothing is stored anywhere.
 */
export function ShareButton({
  path,
  message,
  quotes,
  signature,
  label = copy.button,
  onBand = false,
}: {
  /** "/canto-diario/o-silencio-tambem-ora" */
  path: string;
  /** What goes before the link in WhatsApp. */
  message: string;
  /** The sentences to choose from for the image. */
  quotes: readonly string[];
  /** Under the sentence: "Débora, no Canto Diário". */
  signature: string;
  label?: string;
  onBand?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState(quotes[0] ?? message);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (open && canvas.current) void drawShareImage(canvas.current, quote, signature);
  }, [open, quote, signature]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);

  const link = origin + path;
  const download = () =>
    canvas.current?.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "canto.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn("no-print", onBand && onBandButton)}
        onClick={() => {
          setOrigin(window.location.origin);
          setOpen(true);
        }}
      >
        <Send aria-hidden />
        {label}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={copy.title} side="ask">
        <div className="flex flex-col gap-3">
          <canvas
            ref={canvas}
            width={1080}
            height={1080}
            role="img"
            aria-label={copy.imageLabel(quote, signature)}
            className="mx-auto w-full max-w-[380px] rounded-lg"
          />
          {quotes.length > 1 && (
            <div>
              <label htmlFor={id} className="mb-1 block font-bold">
                {copy.quote}
              </label>
              <select
                id={id}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                className={fieldClass}
              >
                {quotes.map((q) => (
                  <option key={q}>{q}</option>
                ))}
              </select>
            </div>
          )}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants()}
          >
            <Send aria-hidden />
            {copy.whatsapp}
            <span className="sr-only"> {t.common.opensInNewTab}</span>
          </a>
          <Button type="button" variant="outline" onClick={download}>
            <ImageDown aria-hidden />
            {copy.download}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              navigator.clipboard?.writeText(link).then(
                () => setCopied(true),
                () => window.open(link, "_blank", "noopener"),
              );
            }}
          >
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-live="polite">{copied ? copy.copied : copy.link}</span>
          </Button>
        </div>
      </Sheet>
    </>
  );
}
