import { useEffect, useState } from "react";

const TICK_MS = 55; // 200 runs in about eleven seconds

export interface Replay {
  /** How many runs, oldest first, have happened at the moment shown. */
  count: number;
  /** False when the replay stands at the newest run, which is the ordinary view. */
  inPast: boolean;
  playing: boolean;
  goTo: (count: number) => void;
  toggle: () => void;
}

/**
 * The replay of the runs. The end is kept as null and not as a number, so a new snapshot with more runs is still
 * shown to its end.
 */
export function useReplay(total: number): Replay {
  const [at, setAt] = useState<number | null>(null);
  const [wanted, setWanted] = useState(false);
  const inPast = at !== null && at < total;
  const playing = wanted && inPast;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setAt((n) => (n === null || n + 1 >= total ? null : n + 1)), TICK_MS);
    return () => clearInterval(timer);
  }, [playing, total]);

  return {
    count: inPast ? at : total,
    inPast,
    playing,
    goTo: (count) => {
      setWanted(false);
      setAt(count >= total ? null : Math.max(1, count));
    },
    toggle: () => {
      if (!playing && !inPast) setAt(1); // from the end, play starts over
      setWanted(!playing);
    },
  };
}
