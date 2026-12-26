import { describe, expect, it } from "vitest";
import { closeTab, openTab, parseTabs, pinTab, TAB_LIMIT, tabTitle, type Tab } from "./tabs";

const tab = (href: string, pinned = false): Tab => ({ href, title: href.slice(1), pinned });
const hrefs = (tabs: Tab[]) => tabs.map((t) => t.href);

describe("openTab", () => {
  it("adds a new page last", () => {
    expect(hrefs(openTab([tab("/a")], { href: "/b", title: "B" }))).toEqual(["/a", "/b"]);
  });
  it("keeps one tab per path and remembers its last filters", () => {
    const tabs = openTab([tab("/a?mes=1"), tab("/b")], { href: "/a?mes=2", title: "A" });
    expect(hrefs(tabs)).toEqual(["/a?mes=2", "/b"]);
  });
  it("over the limit closes the oldest that isn't pinned", () => {
    const full = [tab("/fixa", true), ...Array.from({ length: TAB_LIMIT - 1 }, (_, i) => tab(`/${i}`))];
    const tabs = openTab(full, { href: "/nova", title: "Nova" });
    expect(tabs).toHaveLength(TAB_LIMIT);
    expect(hrefs(tabs)).toContain("/fixa");
    expect(hrefs(tabs)).not.toContain("/0");
    expect(hrefs(tabs).at(-1)).toBe("/nova");
  });
});

describe("closeTab", () => {
  const tabs = [tab("/a"), tab("/b"), tab("/c")];
  it("closing the current one opens the next, or the one before", () => {
    expect(closeTab(tabs, "/b", "/b?x=1").goTo).toBe("/c");
    expect(closeTab(tabs, "/c", "/c").goTo).toBe("/b");
  });
  it("closing another one stays here", () => {
    expect(closeTab(tabs, "/a", "/b")).toMatchObject({ goTo: null, closedCurrent: false });
  });
  it("closing the last one says so and leaves nothing", () => {
    expect(closeTab([tab("/a")], "/a", "/a")).toEqual({ tabs: [], goTo: null, closedCurrent: true });
  });
});

describe("pinTab, parseTabs, tabTitle", () => {
  it("pins to the left and releases", () => {
    const pinned = pinTab([tab("/a"), tab("/b")], "/b");
    expect(hrefs(pinned)).toEqual(["/b", "/a"]);
    expect(pinTab(pinned, "/b")[0].pinned).toBe(false);
  });
  it("ignores broken or foreign data", () => {
    expect(parseTabs("nope")).toEqual([]);
    expect(parseTabs('[{"href":"//evil.example","title":"x"},{"href":"/a","title":"A"}]')).toEqual([
      { href: "/a", title: "A", pinned: false },
    ]);
  });
  it("cuts the app's name", () => expect(tabTitle("Agenda · Canto")).toBe("Agenda"));
});
