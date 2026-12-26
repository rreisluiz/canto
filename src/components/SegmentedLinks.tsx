import Link from "next/link";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; active: boolean };

/**
 * Links that look like a segmented control, e.g. "Próximas | Anteriores". Each
 * option is a URL, so the server filters and refresh/back keep the choice.
 * The white pill under the active option slides to the new one (it stays
 * the same element between renders, so its position animates).
 */
export function SegmentedLinks({ label, items }: { label: string; items: Item[] }) {
  const active = items.findIndex((item) => item.active);
  const gaps = (items.length - 1) * 0.25; // gap-1 between options, in rem
  return (
    <div
      role="group"
      aria-label={label}
      className="relative grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-sunken p-1"
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-1 left-1 rounded-sm bg-surface transition-[transform,opacity] duration-300 ease-soft",
          active < 0 && "opacity-0",
        )}
        style={{
          width: `calc((100% - 0.5rem - ${gaps}rem) / ${items.length})`,
          transform: `translateX(calc(${Math.max(active, 0)} * (100% + 0.25rem)))`,
        }}
      />
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "relative flex min-h-11 items-center justify-center rounded-sm px-3 text-sm font-medium focus-visible:outline-3 focus-visible:outline-gold",
            item.active ? "text-ink" : "text-soft hover:text-ink",
          )}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}
