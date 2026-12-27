// The Runs page's skyline: every recorded run as a bar, in the order of time. Pure functions.

import { dayText } from "./core";
import type { Run } from "./snapshot";

export interface Bar {
  run: Run;
  /** 0..1; grows with the root of the run's length, as the marks of the Overview's ring do. */
  height: number;
}

const LOWEST = 0.05; // a run of a few seconds is still to be seen

export function skylineOf(runs: readonly Run[]): Bar[] {
  const sorted = [...runs].sort((a, b) => a.start.localeCompare(b.start) || a.run_id.localeCompare(b.run_id));
  const longest = Math.max(1, ...sorted.map((r) => r.duration_s ?? 0));
  return sorted.map((run) => ({ run, height: Math.max(LOWEST, Math.sqrt((run.duration_s ?? 0) / longest)) }));
}

export interface DayMark {
  day: string; // YYYY-MM-DD
  text: string; // "7 Dec"
  /** Where the day begins, 0..1 of the skyline's width. */
  at: number;
  /** How much of that width it has before the next day. */
  room: number;
}

/** Each day's name at its first run; a day narrower than `apart` goes without, so no two names touch. */
export function dayMarks(bars: readonly Bar[], apart = 0.09): DayMark[] {
  const days = bars.flatMap((b, i) => {
    const day = b.run.start.slice(0, 10);
    return i > 0 && bars[i - 1].run.start.startsWith(day) ? [] : [{ day, text: dayText(b.run.start), at: i / bars.length }];
  });
  return days.map((d, i) => ({ ...d, room: (days[i + 1]?.at ?? 1) - d.at })).filter((d) => d.room >= apart);
}
