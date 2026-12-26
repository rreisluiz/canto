"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Maximize, Minus, MonitorUp, Plus, WifiOff } from "lucide-react";
import { goldButton } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { countdown, stageState, type LiveState } from "@/lib/domain/live";
import { passedPart } from "@/lib/domain/program";
import { formatDateLong, formatTime } from "@/lib/domain/time";
import type { LiveDay, LiveItem } from "@/lib/queries/live";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";
import { toggleFullscreen, useAwake, useLive } from "./useLive";

const copy = t.live;

type Layout = "side" | "band" | "time";
type Setup = { layout: Layout; size: number };
const LAYOUTS: readonly Layout[] = ["side", "band", "time"];
const MIN = 50;
const MAX = 80;

// The TV's arrangement, kept in its browser: each room needs its own.
const KEY = "canto-tela-de-apoio";
const DEFAULT: Setup = { layout: "side", size: 70 };
const listeners = new Set<() => void>();
let kept: { raw: string | null; setup: Setup } = { raw: null, setup: DEFAULT };

function readSetup(): Setup {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return kept.setup;
  }
  if (raw === kept.raw) return kept.setup;
  let setup = DEFAULT;
  try {
    const saved = JSON.parse(raw ?? "") as Partial<Setup>;
    setup = {
      layout: LAYOUTS.find((layout) => layout === saved.layout) ?? DEFAULT.layout,
      size: Math.min(MAX, Math.max(MIN, Number(saved.size) || DEFAULT.size)),
    };
  } catch {
    // Nothing kept, or something else: the default.
  }
  kept = { raw, setup };
  return setup;
}
function keepSetup(setup: Setup) {
  const raw = JSON.stringify(setup);
  kept = { raw, setup };
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    // Only for this visit, then.
  }
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * The TV the stage looks at: a live copy of the projector and, beside it, how
 * long the present moment still has. The copy is the browser's screen sharing,
 * so any program that projects works; nothing is recorded or sent anywhere.
 */
export function StageScreen({ day, now: serverNow }: { day: LiveDay; now: Date }) {
  const { now, state: live, offline } = useLive(day, serverNow);
  const state = stageState(live, day.items, day.programStartsAt, now);
  const setup = useSyncExternalStore(subscribe, readSetup, () => DEFAULT);
  const { layout, size } = setup;
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const awake = useControls();
  useAwake();

  const mirror = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) return setProblem(copy.noMirror);
    try {
      const next = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "monitor" },
        audio: false,
      });
      stream?.getTracks().forEach((track) => track.stop());
      next.getVideoTracks()[0]?.addEventListener("ended", () =>
        setStream((now) => (now === next ? null : now)),
      );
      setStream(next);
      setProblem(null);
    } catch {
      setProblem(copy.mirrorFailed);
    }
  };
  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream]);

  const time = state.to && countdown(state.to, now);
  const part =
    state.current && state.from && state.to ? passedPart(state.from, state.to, now) : 0;
  const view = { day, state, time, part };
  const width = `${size}vw`;
  const height = `${size}vh`;

  return (
    <div
      data-theme="dark"
      className={cn("fixed inset-0 overflow-hidden bg-black text-white", !awake && "cursor-none")}
    >
      {layout !== "time" && (
        <div
          className={cn("absolute top-0 grid place-items-center bg-black", layout === "band" ? "left-1/2 -translate-x-1/2" : "left-0")}
          style={{ width, height }}
        >
          {stream ? (
            <Mirror stream={stream} />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-4 border-2 border-dashed border-white/30 p-6 text-center">
              <Button type="button" className={cn(goldButton, "min-h-16 px-8 text-xl")} onClick={mirror}>
                <MonitorUp aria-hidden />
                {copy.mirror}
              </Button>
              <p role="status" className="max-w-prose text-lg">
                {problem ?? copy.mirrorHint}
              </p>
            </div>
          )}
        </div>
      )}
      {layout === "side" && <Side {...view} size={size} />}
      {layout === "band" && <Band {...view} size={size} />}
      {layout === "time" && <TimeOnly {...view} />}
      {offline && (
        <p role="status" className="absolute top-3 right-3 flex items-center gap-2 rounded-full bg-danger-tint px-4 py-1.5 font-bold text-danger">
          <WifiOff aria-hidden className="size-5" />
          {copy.offline}
        </p>
      )}

      <div
        className={cn(
          "absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-3 bg-night/95 p-4 text-on-night transition-[opacity,translate] duration-300 focus-within:translate-y-0 focus-within:opacity-100",
          !awake && "translate-y-full opacity-0",
        )}
      >
        <div role="radiogroup" aria-label={copy.layout} className="flex flex-wrap gap-2">
          {LAYOUTS.map((option) => (
            <Button
              key={option}
              type="button"
              role="radio"
              aria-checked={layout === option}
              variant={layout === option ? "default" : "outline"}
              onClick={() => keepSetup({ ...setup, layout: option })}
            >
              {copy.layouts[option]}
            </Button>
          ))}
        </div>
        {layout !== "time" && (
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="icon" className="size-12" aria-label={copy.smaller} disabled={size <= MIN} onClick={() => keepSetup({ ...setup, size: size - 5 })}>
              <Minus aria-hidden />
            </Button>
            <span aria-live="polite" className="tabular min-w-40 text-center font-bold">
              {copy.size(size)}
            </span>
            <Button type="button" variant="outline" size="icon" className="size-12" aria-label={copy.bigger} disabled={size >= MAX} onClick={() => keepSetup({ ...setup, size: size + 5 })}>
              <Plus aria-hidden />
            </Button>
          </div>
        )}
        {layout !== "time" && stream && (
          <Button type="button" variant="outline" onClick={mirror}>
            <MonitorUp aria-hidden />
            {copy.changeMirror}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={toggleFullscreen}>
          <Maximize aria-hidden />
          {copy.fullscreen}
        </Button>
      </div>
    </div>
  );
}

function Mirror({ stream }: { stream: MediaStream }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);
  // Out of the flow: a video's own shape must never push its frame open.
  return (
    <div className="relative size-full min-h-0">
      <video
        ref={video}
        autoPlay
        muted
        playsInline
        className="absolute inset-0 size-full object-contain"
      />
    </div>
  );
}

/** The settings show while somebody moves the mouse or touches, then leave. */
function useControls(): boolean {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    let timer = setTimeout(() => setShown(false), 6000);
    const wake = () => {
      setShown(true);
      clearTimeout(timer);
      timer = setTimeout(() => setShown(false), 4000);
    };
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    events.forEach((name) => window.addEventListener(name, wake));
    return () => {
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, wake));
    };
  }, []);
  return shown;
}

type View = {
  day: LiveDay;
  state: LiveState<LiveItem>;
  time: ReturnType<typeof countdown> | null;
  part: number;
};

/** What the big place says: the moment and its time, or why there is none. */
function wordsOf({ day, state, time }: View) {
  if (state.phase === "other-day") return { label: "", title: formatDateLong(day.startsAt), time: null };
  if (state.phase === "over") return { label: "", title: day.items.length ? copy.ended : copy.empty, time: null };
  if (state.current) return { label: copy.now, title: state.current.title, time: time?.text ?? null };
  return { label: copy.startsIn, title: state.next?.title ?? "", time: time?.text ?? null };
}

const urgent = (view: View) => view.state.current !== null && view.time?.urgency !== "calm";

/** The digits as large as `width` (in vw) and `height` (in vh) allow, however many they are. */
const digits = (text: string, width: number, height: number) => ({
  fontSize: `min(${((width * 1.72) / Math.max(5, text.length)).toFixed(2)}vw, ${height}vh)`,
});

function Time({ view, width, height }: { view: View; width: number; height: number }) {
  const { time } = wordsOf(view);
  if (!time) return null;
  return (
    <p
      role="timer"
      className={cn("tabular leading-none font-extrabold", urgent(view) ? "text-white" : "text-gold")}
      style={digits(time, width, height)}
    >
      {time}
    </p>
  );
}

function Bar({ view }: { view: View }) {
  if (!view.state.current) return null;
  return (
    <span aria-hidden className="block h-[1.6vh] w-full overflow-hidden rounded-full bg-white/25">
      <span
        className={cn("block h-full origin-left", urgent(view) ? "bg-white" : "bg-gold")}
        style={{ transform: `scaleX(${view.part})` }}
      />
    </span>
  );
}

/** The last minute, and after it, change the whole ground: seen without reading. */
const ground = (view: View) =>
  cn("transition-colors duration-700", urgent(view) ? "bg-stage-alert" : "bg-black");

function Side(view: View & { size: number }) {
  const { size, state } = view;
  const words = wordsOf(view);
  const wide = 100 - size;
  return (
    <>
      <section
        className={cn("absolute top-0 right-0 flex flex-col items-center justify-center gap-[2vh] px-[1vw] text-center", ground(view))}
        style={{ width: `${wide}vw`, height: `${size}vh` }}
      >
        <p className={cn("font-extrabold", !urgent(view) && "text-gold")} style={{ fontSize: `${wide * 0.085}vw` }}>
          {words.label}
        </p>
        <h1 className="line-clamp-3 leading-[1.05] font-extrabold text-balance" style={{ fontSize: `${wide * 0.13}vw` }}>
          {words.title}
        </h1>
        <Time view={view} width={wide - 2} height={size * 0.4} />
        <Bar view={view} />
      </section>
      <section
        className="absolute inset-x-0 bottom-0 flex items-center gap-[2vw] border-t-2 border-white/20 px-[3vw]"
        style={{ height: `${wide}vh` }}
      >
        <Next state={state} size={wide * 0.3} />
      </section>
    </>
  );
}

function Next({ state, size }: { state: LiveState<LiveItem>; size: number }) {
  if (!state.current || !state.next) return null;
  return (
    <>
      <span className="shrink-0 text-white/75" style={{ fontSize: `${size * 0.5}vh` }}>
        {copy.next}
      </span>
      <b className="line-clamp-2 min-w-0 leading-[1.1] font-extrabold" style={{ fontSize: `${size}vh` }}>
        {state.next.title}
      </b>
      <b className="tabular ml-auto font-extrabold text-gold" style={{ fontSize: `${size}vh` }}>
        {formatTime(state.nextAt ?? state.next.startsAt)}
      </b>
    </>
  );
}

function Band(view: View & { size: number }) {
  const { size, state } = view;
  const words = wordsOf(view);
  const high = 100 - size;
  const title = { fontSize: `${high * 0.2}vh` };
  const label = { fontSize: `${high * 0.14}vh` };
  return (
    <section
      className={cn("absolute inset-x-0 bottom-0 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-[2vw] border-t-2 border-white/20 px-[2.5vw]", ground(view))}
      style={{ height: `${high}vh` }}
    >
      <div>
        <p className="text-white/80" style={label}>{words.label}</p>
        <h1 className="line-clamp-2 leading-[1.1] font-extrabold" style={title}>{words.title}</h1>
      </div>
      <Time view={view} width={46} height={high * 0.88} />
      <div className="text-right">
        {state.current && state.next && (
          <>
            <p className="text-white/80" style={label}>
              {copy.nextAt(formatTime(state.nextAt ?? state.next.startsAt))}
            </p>
            <b className="line-clamp-2 leading-[1.1] font-extrabold" style={title}>{state.next.title}</b>
          </>
        )}
      </div>
    </section>
  );
}

function TimeOnly(view: View) {
  const words = wordsOf(view);
  return (
    <section className={cn("absolute inset-0 flex flex-col", ground(view))}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[2vh] px-[4vw] text-center">
        <p className={cn("text-[4.5vh] font-extrabold", !urgent(view) && "text-gold")}>{words.label}</p>
        <h1 className="line-clamp-2 text-[9vh] leading-[1.05] font-extrabold text-balance">{words.title}</h1>
        <Time view={view} width={90} height={46} />
        <Bar view={view} />
      </div>
      <div className="flex h-[19vh] items-center gap-[2vw] border-t-2 border-white/20 bg-black px-[4vw]">
        <Next state={view.state} size={7} />
      </div>
    </section>
  );
}
