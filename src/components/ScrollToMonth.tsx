"use client";

import { useEffect } from "react";

/**
 * On phones (one column of months), brings this month (`id`) into view
 * when the year view opens, so January isn't all you see. Wider screens
 * show several months at once and stay at the top.
 */
export function ScrollToMonth({ id }: { id: string }) {
  useEffect(() => {
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
