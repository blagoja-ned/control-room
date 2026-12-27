import { useCallback, useSyncExternalStore } from "react";

const KEY = "control-room.still";
const QUERY = "(prefers-reduced-motion: reduce)";
const listeners = new Set<() => void>();
let stopped: boolean | null = null; // null: not read yet

function readStopped(): boolean {
  if (stopped === null) {
    try {
      stopped = localStorage.getItem(KEY) === "1";
    } catch {
      stopped = false; // no storage: the choice lasts as long as the page
    }
  }
  return stopped;
}

function subscribe(tell: () => void): () => void {
  const media = window.matchMedia?.(QUERY);
  listeners.add(tell);
  media?.addEventListener("change", tell);
  return () => {
    listeners.delete(tell);
    media?.removeEventListener("change", tell);
  };
}

/** Whether the background moves: not when the system asks for less motion, and not when the visitor stopped it. */
export function useMotion(): { reduced: boolean; still: boolean; toggle: () => void } {
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia?.(QUERY).matches ?? false);
  const chosen = useSyncExternalStore(subscribe, readStopped);
  const toggle = useCallback(() => {
    stopped = !readStopped();
    try {
      localStorage.setItem(KEY, stopped ? "1" : "0");
    } catch {
      // see readStopped
    }
    for (const tell of listeners) tell();
  }, []);
  return { reduced, still: reduced || chosen, toggle };
}
