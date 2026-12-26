"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * A native <dialog>: focus stays inside, Esc and a tap outside close it, and
 * focus returns to what opened it. `side` = where it comes from: a panel on
 * the right on computers and a sheet from the bottom on phones ("panel"),
 * the menu from the left ("menu"), or a small question in the middle ("ask").
 */
export function Sheet({
  open,
  onClose,
  title,
  side = "panel",
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: "panel" | "menu" | "ask";
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={cn(
        "canto-sheet no-print m-0 max-h-none max-w-none overflow-auto bg-page p-0 text-ink backdrop:bg-night/45",
        side === "panel" &&
          "fixed inset-x-0 top-auto bottom-0 max-h-[92dvh] w-full rounded-t-[16px] lg:inset-y-0 lg:right-0 lg:left-auto lg:h-dvh lg:max-h-none lg:w-[460px] lg:rounded-none lg:border-l lg:border-line",
        side === "menu" && "fixed inset-y-0 left-0 h-dvh w-[300px] max-w-[88vw]",
        side === "ask" && "fixed inset-0 m-auto h-fit max-h-[94dvh] w-[min(92vw,480px)] rounded-xl",
        className,
      )}
      data-side={side}
    >
      {open && (
        <div className={cn(side === "menu" ? "h-full" : "p-5 lg:p-7")}>
          {side !== "menu" && (
            <header className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-section font-extrabold">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.common.close}
                className="-mr-2 inline-grid size-12 place-items-center rounded-md hover:bg-sunken"
              >
                <X aria-hidden className="size-6" />
              </button>
            </header>
          )}
          {children}
        </div>
      )}
    </dialog>
  );
}
