import Link from "next/link";
import {
  CircleAlert,
  CircleCheck,
  Clock,
  Info,
  Lock,
  Pencil,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatTime, localDayKey, toLocal } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// The small shared pieces of the design (docs/DESIGN.md). They hold the look,
// never data: a page gives them words. Everything here works on the server.

const month = (at: Date) =>
  toLocal(at).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
const monthLong = (at: Date) => toLocal(at).toLocaleDateString("pt-BR", { month: "long" });
const weekday = (at: Date) =>
  toLocal(at).toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
const weekdayShort = (at: Date) =>
  toLocal(at).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");

export const dayParts = { month, monthLong, weekday, weekdayShort };

/** A page's title and its actions on the right (below it on phones). */
export function PageHead({
  title,
  above,
  children,
  className,
}: {
  title: React.ReactNode;
  above?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}
    >
      <div className="min-w-0">
        {above && <p className="mb-1 text-sm font-semibold text-primary">{above}</p>}
        <h1 className="text-title font-extrabold tracking-tight text-balance">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}

/** A section's title. `line` draws the line the list under it starts from. */
export function SectionTitle({
  id,
  children,
  aside,
  line = false,
  className,
}: {
  id?: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
  line?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-1",
        line && "border-b border-line pb-3",
        className,
      )}
    >
      <h2 id={id} className="text-section font-extrabold tracking-tight">
        {children}
      </h2>
      {aside}
    </div>
  );
}

/**
 * The day as the biggest thing on the page: "24" and "sábado, outubro"
 * under it. `s`/`S`: its size on phones and computers before `--dz`
 * (docs/DESIGN.md has the table).
 */
export function BigDay({
  date,
  s,
  S,
  caption,
  className,
  captionClassName,
}: {
  date: Date;
  s: number;
  S: number;
  caption?: string;
  className?: string;
  captionClassName?: string;
}) {
  return (
    <time dateTime={localDayKey(date)} className={cn("block shrink-0 text-primary", className)}>
      <span className="dz block" style={{ "--s": s, "--S": S } as React.CSSProperties}>
        {toLocal(date).getDate()}
      </span>
      <span className={cn("mt-2 block text-sm font-bold whitespace-nowrap", captionClassName)}>
        {caption ?? `${weekday(date)}, ${monthLong(date)}`}
      </span>
    </time>
  );
}

/** A day in a list: the number and "out" or "sáb" under it. */
export function RowDay({
  date,
  under = "month",
  muted = false,
}: {
  date: Date;
  under?: "month" | "weekday" | "both";
  muted?: boolean;
}) {
  return (
    <time
      dateTime={localDayKey(date)}
      className={cn("block w-[72px] shrink-0 text-primary", muted && "text-soft")}
    >
      <span className="dz block" style={{ "--s": 46, "--S": 53 } as React.CSSProperties}>
        {toLocal(date).getDate()}
      </span>
      <span className="mt-1.5 block text-xs font-semibold whitespace-nowrap text-ink">
        {under === "month"
          ? month(date)
          : under === "weekday"
            ? weekdayShort(date)
            : `${weekdayShort(date)}, ${month(date)}`}
      </span>
    </time>
  );
}

/** A list of rows separated by lines. */
export function Rows({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <ul className={cn("[&>li]:border-t [&>li]:border-line [&>li:last-child]:border-b", className)}>
      {children}
    </ul>
  );
}

export type Tone = "ok" | "warn" | "danger" | "soft" | "gold";
const toneClass: Record<Tone, string> = {
  ok: "text-ok",
  warn: "text-warn",
  danger: "text-danger",
  soft: "text-soft",
  gold: "text-gold-text",
};
const toneIcon: Record<Tone, LucideIcon> = {
  ok: CircleCheck,
  warn: Clock,
  danger: TriangleAlert,
  soft: Info,
  gold: Info,
};

/** A state in words, with its icon: never color alone. */
export function Mark({
  tone,
  icon,
  children,
  className,
}: {
  tone: Tone;
  icon?: LucideIcon;
  children: React.ReactNode;
  className?: string;
}) {
  const Icon = icon ?? toneIcon[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-bold",
        toneClass[tone],
        className,
      )}
    >
      <Icon aria-hidden className="size-[18px] shrink-0" />
      <span>{children}</span>
    </span>
  );
}

/** An answer to an escala: Confirmou, Aguardando, Não pode. */
export function AnswerMark({ status }: { status: "pending" | "confirmed" | "declined" }) {
  const { answers } = t.kit;
  if (status === "confirmed") return <Mark tone="ok">{answers.confirmed}</Mark>;
  if (status === "declined")
    return (
      <Mark tone="danger" icon={X}>
        {answers.declined}
      </Mark>
    );
  return <Mark tone="warn">{answers.pending}</Mark>;
}

/** Who edits this part: "Você edita" or, with a lock, "Áudio edita". */
export function EditedBy({ mine, name }: { mine: boolean; name: string }) {
  return mine ? (
    <Mark tone="ok" icon={Pencil}>
      {t.kit.youEdit}
    </Mark>
  ) : (
    <Mark tone="soft" icon={Lock}>
      {t.kit.edits(name)}
    </Mark>
  );
}

/** A colored band with something to know or do. */
export function Notice({
  tone = "note",
  icon: Icon,
  children,
  action,
  className,
  role,
}: {
  tone?: "note" | "papyrus" | "warn" | "danger" | "ok";
  icon?: LucideIcon;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  const ground = {
    note: "bg-note",
    papyrus: "bg-papyrus",
    warn: "bg-warn-tint",
    danger: "bg-danger-tint",
    ok: "bg-ok-tint",
  }[tone];
  return (
    <div
      role={role}
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg px-5 py-4",
        ground,
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="mt-0.5 size-[22px] shrink-0 self-start" />}
      <div className="min-w-0 flex-1 basis-60">{children}</div>
      {action}
    </div>
  );
}

/** What went wrong, in place. */
export function ErrorText({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-2 text-sm font-semibold text-danger">
      <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** The day's facts in a papyrus band: Mensagem, Tema, Passagem, Louvor. */
export function Facts({
  items,
  className,
}: {
  items: { label: string; value: React.ReactNode }[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "flex flex-wrap gap-x-12 gap-y-4 rounded-lg bg-papyrus px-5 py-4 sm:px-6 sm:py-5",
        className,
      )}
    >
      {items.map(({ label, value }) => (
        <div key={label} className="min-w-28">
          <dt className="text-xs font-medium text-soft">{label}</dt>
          <dd className="font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A label over its field, with a hint under it. */
export function Field({
  label,
  hint,
  htmlFor,
  optional = false,
  children,
  className,
}: {
  label: string;
  hint?: React.ReactNode;
  htmlFor?: string;
  optional?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="font-bold">
        {label}
        {optional && <span className="font-medium text-soft"> ({t.kit.optional})</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-soft">{hint}</p>}
    </div>
  );
}

/** A choice between a few things, as links: "Lista | Semana | Mês | Ano". */
export function Segments({
  label,
  items,
  className,
}: {
  label: string;
  items: { href: string; label: string; active: boolean }[];
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "inline-flex max-w-full overflow-x-auto rounded-md border-[1.5px] border-primary",
        className,
      )}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          scroll={false}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "grid min-h-[45px] place-items-center px-2.5 text-center text-sm leading-tight font-bold text-primary -outline-offset-2 sm:px-5 sm:text-base sm:whitespace-nowrap",
            item.active ? "bg-primary text-on-primary" : "hover:bg-primary/8",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/** Tabs under a page's title, as links: "Pessoas | Ministérios | Quem pode o quê". */
export function PageTabs({
  label,
  items,
}: {
  label: string;
  items: { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="mb-7 flex gap-7 overflow-x-auto border-b border-line">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "-mb-px flex min-h-12 items-center border-b-[3px] font-bold whitespace-nowrap -outline-offset-2",
            item.active
              ? "border-primary text-primary"
              : "border-transparent text-soft hover:text-ink",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/** A link that looks like a button. */
export function LinkButton({
  href,
  variant = "outline",
  className,
  children,
  ...props
}: React.ComponentProps<typeof Link> & { variant?: "default" | "outline" | "gold" }) {
  return (
    <Link
      href={href}
      className={cn(
        buttonVariants({ variant: variant === "gold" ? "default" : variant }),
        variant === "gold" && goldButton,
        className,
      )}
      {...props}
    >
      {children}
    </Link>
  );
}

/** The one gold button, only over petróleo. */
export const goldButton =
  "border-transparent bg-gold-night text-[#12282A] hover:bg-gold-night/90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white";
/** The quiet button over petróleo. */
export const onBandButton =
  "border-white/60 bg-transparent text-white hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white";

/** An underlined action inside text. */
export const textLink =
  "inline-flex min-h-11 items-center gap-1.5 font-bold text-primary underline decoration-1 underline-offset-4 hover:decoration-2";

/** My own part, on gold. */
export function MyPart({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block rounded-sm bg-mine px-2.5 py-0.5 text-sm font-bold text-ink">
      {children}
    </span>
  );
}

/** "Nada por aqui" with a way forward. */
export function Empty({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg bg-sunken px-6 py-7">
      <p className="max-w-prose">{children}</p>
      {action}
    </div>
  );
}

/** "às 09:30" */
export const atTime = (at: Date) => t.kit.at(formatTime(at));
