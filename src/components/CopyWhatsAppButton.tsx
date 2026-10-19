"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { whatsapp } = t;

const secondary =
  "no-print h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

/**
 * "Copiar p/ WhatsApp": copies the program text, then says "Copiado" for a
 * moment. Where the browser can't copy (e.g. the dev server opened by IP on
 * a phone, which is not HTTPS), it shows the text selected to copy by hand,
 * with "Abrir no WhatsApp" (wa.me with the text, to choose the chat).
 */
export function CopyWhatsAppButton({
  text,
  label,
  className,
}: {
  text: string;
  /** The button's words; default "Copiar p/ WhatsApp". */
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setManual(true);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={copy} className={cn(secondary, className)}>
        {copied ? <Check aria-hidden className="animate-pop" /> : <Copy aria-hidden />}
        {copied ? whatsapp.copied : (label ?? whatsapp.copy)}
      </Button>
      <span role="status" className="sr-only">
        {copied ? whatsapp.copiedHint : ""}
      </span>

      <Dialog open={manual} onOpenChange={setManual}>
        <DialogContent
          showCloseButton={false}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            textRef.current?.focus();
            textRef.current?.select();
          }}
          className="rounded-[12px] border-hairline bg-paper text-ink shadow-none"
        >
          <DialogTitle className="font-display text-lg leading-6 font-medium">
            {whatsapp.manualTitle}
          </DialogTitle>
          <DialogDescription className="text-[15px] leading-[22px] text-stone">
            {whatsapp.manualBody}
          </DialogDescription>
          <textarea
            ref={textRef}
            readOnly
            value={text}
            rows={12}
            className="w-full rounded-[8px] border border-hairline bg-paper-sunk p-3 text-sm leading-5 text-ink focus-visible:outline-2 focus-visible:outline-brass"
          />
          <DialogFooter className="gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center rounded-[8px] border border-hairline bg-paper px-4 text-[15px] font-medium text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass"
            >
              {whatsapp.openWhatsApp}
              <span className="sr-only"> {t.common.opensInNewTab}</span>
            </a>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setManual(false)}
              className="h-11 text-[15px]"
            >
              {whatsapp.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
