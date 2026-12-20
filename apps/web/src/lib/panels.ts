/**
 * Which of the world's panels is open (DECISIONS C96): one at a time.
 *
 * WHY. The envelopes, the mirror, the friends' panel and the report each kept an `open` of their own.
 * So two could be open at once, one over the other (the mirror under the inspector, as a screenshot
 * showed), each with its own way of closing, and nothing on one of them led to another. Now there is
 * one answer to "what is open", every panel asks it, and opening one is closing the rest. The four
 * that are about the echo share a row of tabs (`components/world/Panel.tsx`), which is only this
 * asked for again with another name.
 *
 * It also carries how many envelopes are waiting, so the tab can say so without the tab knowing the
 * envelopes.
 */
import { useSyncExternalStore } from "react";

/**
 * The echo's pages, in the order their tabs stand, and the report, which is not about the echo. `live` is the
 * network learning as they play (C118); `guesses` are the envelopes, which the open village no longer has (C116).
 */
export const ECHO_TABS = ["live", "guesses", "portrait", "friends", "privacy"] as const;
export type EchoTab = (typeof ECHO_TABS)[number];
/** `room`: the door of a village room (C101), not about the echo either. */
export type PanelName = EchoTab | "report" | "room" | "encounter" | "visit";

let current: PanelName | null = null;
let waiting = 0;
/** The tabs this page has: a demo has no live network, and the open village no envelopes. */
let shown: readonly EchoTab[] = ["guesses", "portrait", "friends", "privacy"];
const subs = new Set<() => void>();
const tell = () => subs.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => void subs.delete(fn);
};

export const panelNow = (): PanelName | null => current;

export function openPanel(name: PanelName): void {
  if (current === name) return;
  current = name;
  tell();
}

/** Close whatever is open; with a name, only if that is the one open. */
export function closePanel(only?: PanelName): void {
  if (current === null || (only && current !== only)) return;
  current = null;
  tell();
}

export const togglePanel = (name: PanelName): void => (current === name ? closePanel() : openPanel(name));

export function setWaiting(n: number): void {
  if (waiting === n) return;
  waiting = n;
  tell();
}

/**
 * Which of the echo's pages there are here. The world's page says so once (`ParcelCanvas.tsx`). Where the live network
 * learns, the old reading along eight named lines is not shown: a person is a point whose directions have no names
 * (C118). It is still there for the demo and the studies, which have no live network.
 */
export function setTabs(has: { live: boolean; guesses: boolean }): void {
  const next = ECHO_TABS.filter((name) => (name === "live" ? has.live : name === "guesses" ? has.guesses : name === "portrait" ? !has.live : true));
  if (next.length === shown.length && next.every((name, i) => name === shown[i])) return;
  shown = next;
  tell();
}
export const tabsNow = (): readonly EchoTab[] => shown;
export const useTabs = (): readonly EchoTab[] => useSyncExternalStore(subscribe, tabsNow, tabsNow);

export const usePanel = (): PanelName | null => useSyncExternalStore(subscribe, panelNow, () => null);
export const useWaiting = (): number => useSyncExternalStore(subscribe, () => waiting, () => 0);
