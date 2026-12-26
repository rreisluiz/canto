"use client";

import { useSyncExternalStore } from "react";
import { parseTabs, pathOf, tabsKey, type Tab } from "@/lib/domain/tabs";

// The open tabs of Gestão, kept in this browser only (docs/DECISIONS.md).
// A tiny store outside React, so the row of tabs, the phone's list and
// "Sair" read and change the same list.

const NONE: Tab[] = [];
let owner: string | null = null;
let tabs: Tab[] = NONE;
const listeners = new Set<() => void>();

/** Paths whose page has something typed and not saved yet: closing them asks first. */
const unsaved = new Set<string>();

export const markUnsaved = (href: string) => unsaved.add(pathOf(href));
export const markSaved = (href: string) => unsaved.delete(pathOf(href));
export const isUnsaved = (href: string) => unsaved.has(pathOf(href));

function read(personId: string) {
  if (owner === personId) return;
  owner = personId;
  try {
    tabs = parseTabs(localStorage.getItem(tabsKey(personId)));
  } catch {
    tabs = NONE; // Storage blocked: the tabs live until the page reloads.
  }
}

export function updateTabs(personId: string, change: (tabs: Tab[]) => Tab[]) {
  read(personId);
  tabs = change(tabs);
  try {
    localStorage.setItem(tabsKey(personId), JSON.stringify(tabs));
  } catch {
    // Same as above: nothing to do, the list in memory still works.
  }
  listeners.forEach((listener) => listener());
}

/** Sair: a shared computer doesn't keep what I had open. */
export function clearTabs(personId: string) {
  updateTabs(personId, () => []);
  unsaved.clear();
}

export function useTabs(personId: string): Tab[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => {
      read(personId);
      return tabs;
    },
    () => NONE,
  );
}
