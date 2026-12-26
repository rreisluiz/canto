import { cn } from "@/lib/utils";

const bar = { ok: "bg-primary", warn: "bg-warn", full: "bg-danger" } as const;

/** "38 de 400 e-mails enviados hoje" and how much of the limit that is. */
export function UsageBar({
  label,
  percent,
  level = "ok",
}: {
  label: string;
  percent: number;
  level?: keyof typeof bar;
}) {
  const shown = Math.min(100, Math.round(percent));
  return (
    <div className="w-full max-w-md">
      <p className="tabular font-extrabold">{label}</p>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={shown}
        className="mt-2 h-3 overflow-hidden rounded-full bg-sunken"
      >
        <div
          className={cn("h-full rounded-full", bar[level])}
          style={{ width: `${percent > 0 ? Math.max(shown, 1) : 0}%` }}
        />
      </div>
    </div>
  );
}
