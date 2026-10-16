import Link from "next/link";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; active: boolean };

/**
 * Links that look like a segmented control, e.g. "Próximas | Anteriores". Each
 * option is a URL, so the server filters and refresh/back keep the choice.
 */
export function SegmentedLinks({ label, items }: { label: string; items: Item[] }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-[8px] bg-paper-sunk p-1"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-center rounded-[6px] px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brass",
            item.active ? "bg-paper text-ink" : "text-stone hover:text-ink",
          )}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}
