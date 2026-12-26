"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { adjustmentsOfToday, liveState } from "@/lib/domain/live";
import type { LiveDay, LiveTaps } from "@/lib/queries/live";

const ASK_MS = 3_000;
const PROGRAM_MS = 60_000;

/**
 * The live program on one screen. It ticks every second with the server's
 * clock, asks every 3 s what the others tapped, and reads the program again
 * every minute. Without internet the time goes on, and `offline` says so.
 */
export function useLive(day: LiveDay, serverNow: Date) {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  const [asked, setAsked] = useState<{ taps: LiveTaps; over: LiveTaps } | null>(null);
  const [offline, setOffline] = useState(false);
  /** Server time minus this device's. */
  const offset = useRef(0);
  const turn = useRef(0);

  const ask = useCallback(async () => {
    const mine = ++turn.current;
    const sent = Date.now();
    try {
      const response = await fetch(`/ao-vivo/${day.id}/estado`, { cache: "no-store" });
      // Signed out in the meantime: the answer is the sign-in page.
      if (!response.ok || response.redirected) throw new Error(String(response.status));
      const body = (await response.json()) as { now: number; taps: LiveTaps };
      // An older question answered late must not undo a newer answer.
      if (mine !== turn.current) return;
      offset.current = body.now - (sent + Date.now()) / 2;
      setAsked({ taps: body.taps, over: day.taps });
      setOffline(false);
    } catch {
      if (mine === turn.current) setOffline(true);
    }
  }, [day.id, day.taps]);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date(Date.now() + offset.current)), 250);
    return () => clearInterval(tick);
  }, []);
  useEffect(() => {
    const first = setTimeout(ask, 0);
    const timer = setInterval(ask, ASK_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void ask();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ask]);
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), PROGRAM_MS);
    return () => clearInterval(timer);
  }, [router]);

  // A page read again by the server is newer than the last answer.
  const taps = asked && asked.over === day.taps ? asked.taps : day.taps;
  const { state, changes } = useMemo(() => {
    const starts = new Map(taps.starts.map(([id, time]) => [id, new Date(time)]));
    const all = new Map(taps.adjustments.map(([id, c]) => [id, { ...c, at: new Date(c.at) }]));
    const changes = adjustmentsOfToday(all, now);
    return { changes, state: liveState(day.items, starts, now, changes) };
  }, [day.items, taps, now]);
  return { now, state, changes, offline, tapped: taps.starts.length > 0, ask };
}

/** Keeps the screen from sleeping while the page is open and visible. */
export function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const hold = async () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (gone) void next.release();
        else lock = next;
      } catch {
        // Low battery, or not allowed: the screen may sleep, nothing breaks.
      }
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, []);
}

export function toggleFullscreen() {
  // Refused (an iPhone, for example): the page stays as it is.
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
