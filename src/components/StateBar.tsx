import {
  CalendarClock,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  EyeOff,
  FilePen,
  Lightbulb,
  LoaderCircle,
  Lock,
  Pencil,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** Where an item stands. The same words, icons and colors on every screen. */
export type ItemState =
  | "new"
  | "draft"
  | "proposal"
  | "review"
  | "scheduled"
  | "published"
  | "open"
  | "hidden"
  | "closed"
  | "cancelled";

/** What happened to the last thing I typed. */
export type SaveStatus = "saved" | "dirty" | "saving" | "failed";

const looks: Record<ItemState, { icon: LucideIcon; bar: string; seal: string; tag: string }> = {
  new: { icon: PencilLine, bar: "border-soft bg-sunken", seal: "bg-soft text-page", tag: "bg-sunken text-ink" },
  draft: { icon: FilePen, bar: "border-soft bg-sunken", seal: "bg-soft text-page", tag: "bg-sunken text-ink" },
  proposal: { icon: Lightbulb, bar: "border-gold bg-gold-tint", seal: "bg-gold-text text-page", tag: "bg-gold-tint text-gold-text" },
  review: { icon: Clock, bar: "border-warn bg-warn-tint", seal: "bg-warn text-page", tag: "bg-warn-tint text-warn" },
  scheduled: { icon: CalendarClock, bar: "border-space-line bg-space", seal: "bg-primary text-on-primary", tag: "bg-space text-ink" },
  published: { icon: CircleCheck, bar: "border-ok bg-ok-tint", seal: "bg-ok text-page", tag: "bg-ok-tint text-ok" },
  open: { icon: Pencil, bar: "border-gold bg-gold-tint", seal: "bg-gold-text text-page", tag: "bg-gold-tint text-gold-text" },
  hidden: { icon: EyeOff, bar: "border-soft bg-sunken", seal: "bg-soft text-page", tag: "bg-sunken text-ink" },
  closed: { icon: Lock, bar: "border-primary bg-papyrus", seal: "bg-primary text-on-primary", tag: "bg-papyrus text-ink" },
  cancelled: { icon: CircleX, bar: "border-danger bg-danger-tint", seal: "bg-danger text-page", tag: "bg-danger-tint text-danger" },
};

const saves: Record<SaveStatus, { icon: LucideIcon; className: string }> = {
  saved: { icon: CircleCheck, className: "text-ok" },
  dirty: { icon: Pencil, className: "text-warn" },
  saving: { icon: LoaderCircle, className: "text-soft [&_svg]:animate-spin" },
  failed: { icon: CircleAlert, className: "text-danger" },
};

/**
 * "Where does this stand?", answered in one band that stays in view while the
 * page scrolls: the state in bold, who sees it, what I am doing here
 * (Editando, Só leitura) and whether my changes are saved. When the state
 * changes, the seal pops, so publishing is seen to have worked.
 * docs/DESIGN.md, "State of an item".
 */
export function StateBar({
  state,
  title = t.state.names[state],
  detail,
  mode,
  save,
  action,
  sticky = true,
  className,
}: {
  state: ItemState;
  title?: string;
  /** Who sees it now, and what happens next. One or two short sentences. */
  detail?: React.ReactNode;
  mode?: string;
  save?: SaveStatus;
  action?: React.ReactNode;
  sticky?: boolean;
  className?: string;
}) {
  const { icon: Icon, bar, seal } = looks[state];
  const Save = save && saves[save].icon;
  return (
    <section
      aria-label={t.state.label}
      className={cn(
        "state-bar no-print flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border-t-4 px-3.5 py-2.5 transition-colors duration-300 sm:px-5 sm:py-3",
        sticky && "sticky top-2 z-10 lg:top-[76px]",
        bar,
        className,
      )}
    >
      <span
        key={state}
        aria-hidden
        className={cn("grid size-10 shrink-0 animate-pop place-items-center rounded-full", seal)}
      >
        <Icon className="size-[22px]" />
      </span>
      <div role="status" className="min-w-0 flex-1 basis-48 animate-none!">
        <p className="leading-tight font-extrabold">{title}</p>
        {detail && <p className="text-xs">{detail}</p>}
      </div>
      {(mode || save) && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs font-bold max-sm:basis-full max-sm:pl-14">
          {mode && <span>{mode}</span>}
          {save && Save && (
            <span
              role="status"
              className={cn("inline-flex items-center gap-1.5 animate-none!", saves[save].className)}
            >
              <Save aria-hidden className="size-[18px] shrink-0" />
              {t.state.saves[save]}
            </span>
          )}
        </p>
      )}
      {action}
    </section>
  );
}

/** The same state inside a list: icon and word on a tinted label. */
export function StateTag({ state, children }: { state: ItemState; children?: React.ReactNode }) {
  const { icon: Icon, tag } = looks[state];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
        tag,
      )}
    >
      <Icon aria-hidden className="size-[18px] shrink-0" />
      {children ?? t.state.names[state]}
    </span>
  );
}

/** An event's program: draft or published, how much is missing, and what I can change. */
export function ProgramState({
  event,
  open,
  mode,
  save,
}: {
  event: { status: string; cancelReason?: string | null; proposed: boolean; published: boolean };
  /** Points of the day still open. */
  open: number;
  mode?: string;
  save?: SaveStatus;
}) {
  const copy = t.state.program;
  const missing = open > 0 ? ` ${copy.missing(open)}` : "";
  if (event.status === "cancelled")
    return <StateBar state="cancelled" detail={event.cancelReason} mode={mode} />;
  if (event.proposed)
    return <StateBar state="proposal" detail={t.agendaApp.proposedHint} mode={mode} save={save} />;
  return event.published ? (
    <StateBar state="published" title={copy.published} detail={copy.publishedHint + missing} mode={mode} save={save} />
  ) : (
    <StateBar state="draft" title={copy.draft} detail={copy.draftHint + missing} mode={mode} save={save} />
  );
}
