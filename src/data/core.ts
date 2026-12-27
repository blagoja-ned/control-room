// The geometry of the Overview's living core: the parts on a ring with their data flows between them, the usage
// windows as two arcs inside it, and the recorded runs as marks around it. Pure functions in the drawing's own
// units (a square of CORE.size); the drawing itself is src/components/core/.

import type { PartGraph } from "./graph";
import type { Run } from "./snapshot";

export const CORE = {
  size: 720,
  centre: 360,
  usage: [96, 84], // the arcs' radii: the 5-hour window, the 7-day window
  flows: 122, // how near to the centre a flow passes
  parts: 196,
  runs: 268, // where a run's mark begins
  shortest: 6, // the length of a mark
  longest: 46,
  days: 330,
} as const;

/** The part of the circle left open at the top, between the newest and the oldest run. */
const RUN_GAP = 10;

export interface Point {
  x: number;
  y: number;
}

/** A point `radius` from the centre, `angle` degrees clockwise from the top. */
export function polar(radius: number, angle: number): Point {
  const t = ((angle - 90) * Math.PI) / 180;
  const round = (n: number) => Math.round(n * 100) / 100;
  return { x: round(CORE.centre + radius * Math.cos(t)), y: round(CORE.centre + radius * Math.sin(t)) };
}

export interface RunMark {
  run: Run;
  angle: number;
  from: Point;
  to: Point;
}

/**
 * One mark for each run, oldest first, evenly spaced clockwise from the top. By order and not by the clock: most runs
 * fall on a few busy days, and by the clock those would be one block and the quiet days empty. A mark's length grows
 * with the root of the run's length, so a two-hour run does not make a ten-minute one vanish.
 */
export function runMarks(runs: readonly Run[]): RunMark[] {
  const sorted = [...runs].sort((a, b) => a.start.localeCompare(b.start) || a.run_id.localeCompare(b.run_id));
  const longest = Math.max(1, ...sorted.map((r) => r.duration_s ?? 0));
  const step = (360 - 2 * RUN_GAP) / Math.max(1, sorted.length - 1);
  return sorted.map((run, i) => {
    const angle = RUN_GAP + i * step;
    const share = Math.sqrt((run.duration_s ?? 0) / longest);
    return {
      run,
      angle,
      from: polar(CORE.runs, angle),
      to: polar(CORE.runs + CORE.shortest + share * (CORE.longest - CORE.shortest), angle),
    };
  });
}

export interface DayLabel {
  day: string; // YYYY-MM-DD
  text: string; // "29 Nov"
  at: Point;
  anchor: "start" | "middle" | "end";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-29T..." -> "29 Nov" */
export function dayText(iso: string): string {
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
}

/**
 * Each day's label beside its first run. A day so short that the next one's label would touch it goes without: were
 * its label kept, the longer day after it would seem to belong to it.
 */
export function dayLabels(marks: readonly RunMark[], apart = 9): DayLabel[] {
  const firsts = marks.filter((m, i) => i === 0 || m.run.start.slice(0, 10) !== marks[i - 1].run.start.slice(0, 10));
  return firsts
    .filter((m, i) => i === firsts.length - 1 || firsts[i + 1].angle - m.angle >= apart)
    .map((m) => {
      const side = Math.sin((m.angle * Math.PI) / 180);
      return {
        day: m.run.start.slice(0, 10),
        text: dayText(m.run.start),
        at: polar(CORE.days, m.angle),
        anchor: side > 0.35 ? "start" : side < -0.35 ? "end" : "middle",
      };
    });
}

export interface PartPlace {
  id: string;
  angle: number;
  at: Point;
}

/** The parts evenly on their ring, in the snapshot's order, with the top left free between the last and the first. */
export function partPlaces(graph: PartGraph): PartPlace[] {
  const step = 360 / Math.max(1, graph.nodes.length);
  return graph.nodes.map((n, i) => {
    const angle = (i + 0.5) * step;
    return { id: n.id, angle, at: polar(CORE.parts, angle) };
  });
}

/**
 * A flow as a curve from one part to another that bends round the centre, never through it: its middle is
 * CORE.flows from the centre, on the shorter side (a pair straight across bends clockwise).
 */
export function flowCurve(a: PartPlace, b: PartPlace): string {
  const turn = ((b.angle - a.angle + 540) % 360) - 180; // -180 .. 180, the short way from a to b
  const half = Math.abs(turn) / 2;
  // of a quadratic curve, the middle is a quarter of each end and half of the control point
  const control = 2 * CORE.flows - CORE.parts * Math.cos((half * Math.PI) / 180);
  const c = polar(control, a.angle + (turn === -180 ? 90 : turn / 2));
  return `M ${a.at.x} ${a.at.y} Q ${c.x} ${c.y} ${b.at.x} ${b.at.y}`;
}

/** A name on at most two lines, for the ring: broken at the space nearest its middle when it is long. */
export function nameLines(name: string, limit = 13): string[] {
  if (name.length <= limit) return [name];
  const spaces = [...name].flatMap((c, i) => (c === " " ? [i] : []));
  if (spaces.length === 0) return [name];
  const middle = name.length / 2;
  const cut = spaces.reduce((best, i) => (Math.abs(i - middle) < Math.abs(best - middle) ? i : best));
  return [name.slice(0, cut), name.slice(cut + 1)];
}
