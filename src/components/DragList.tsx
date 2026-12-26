"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * A list whose rows are dragged by a handle, with a mouse or a finger. The
 * handle is a button: with the keyboard, ↑ and ↓ on it move the row. Each row
 * also offers "Subir" and "Descer" in its "⋯", so nothing depends on dragging.
 */
export function DragList<T extends { id: string }>({
  items,
  nameOf,
  onMove,
  render,
  className,
  rowClassName,
}: {
  items: readonly T[];
  nameOf: (item: T) => string;
  /** The row goes to the place `to` (counted without it). */
  onMove: (id: string, to: number) => void;
  /** A row's content; put `handle` where the grip belongs. */
  render: (item: T, handle: ReactNode, index: number) => ReactNode;
  className?: string;
  rowClassName?: string;
}) {
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ id: string; from: number; to: number; dy: number; y: number } | null>(null);

  const placeAt = (y: number, from: number) => {
    const rows = [...(list.current?.children ?? [])];
    let to = 0;
    rows.forEach((row, i) => {
      if (i === from) return;
      const box = row.getBoundingClientRect();
      if (y > box.top + box.height / 2) to += 1;
    });
    return to;
  };

  const handleFor = (item: T, index: number) => (
    <button
      type="button"
      aria-label={t.kit.moveRow(nameOf(item))}
      className="no-print grid h-11 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-md text-soft hover:text-ink focus-visible:outline-3 focus-visible:outline-gold active:cursor-grabbing"
      onKeyDown={(event: KeyboardEvent) => {
        const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
        const to = index + step;
        if (step === 0 || to < 0 || to >= items.length) return;
        event.preventDefault();
        onMove(item.id, to);
      }}
      onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({ id: item.id, from: index, to: index, dy: 0, y: event.clientY });
      }}
      onPointerMove={(event: PointerEvent) =>
        setDrag((now) =>
          now && { ...now, dy: event.clientY - now.y, to: placeAt(event.clientY, now.from) },
        )
      }
      onPointerUp={() => {
        if (drag && drag.to !== drag.from) onMove(drag.id, drag.to);
        setDrag(null);
      }}
      onPointerCancel={() => setDrag(null)}
    >
      <GripVertical aria-hidden className="size-6" />
    </button>
  );

  return (
    <ol ref={list} className={className}>
      {items.map((item, index) => {
        const mine = drag?.id === item.id;
        // Where it would land: a gold line above or below the row there.
        const place = drag && !mine ? (index > drag.from ? index - 1 : index) : -1;
        const above = drag !== null && drag.to !== drag.from && place === drag.to;
        const below =
          drag !== null && drag.to === items.length - 1 && drag.from !== items.length - 1 && index === items.length - 1;
        return (
          <li
            key={item.id}
            style={mine ? { transform: `translateY(${drag.dy}px)` } : undefined}
            className={cn(
              rowClassName,
              mine && "relative z-10 rounded-md bg-surface shadow-lg",
              above && "shadow-[0_-3px_0_var(--gold)]",
              below && "shadow-[0_3px_0_var(--gold)]",
            )}
          >
            {render(item, handleFor(item, index), index)}
          </li>
        );
      })}
    </ol>
  );
}

/** The ids in their new order. */
export function moved(ids: readonly string[], id: string, to: number): string[] {
  const rest = ids.filter((one) => one !== id);
  return [...rest.slice(0, to), id, ...rest.slice(to)];
}
