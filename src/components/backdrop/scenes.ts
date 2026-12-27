import type { Eddy } from "../../data/currents";

/** Where the current turns on each main page, in shares of the window. The page's colours are in backdrop.css. */
const EDDIES: Record<string, { x: number; y: number; radius: number; speed: number }> = {
  "/": { x: 0.34, y: 0.62, radius: 0.36, speed: 46 }, // round the living core
  "/runs": { x: 0.78, y: 0.2, radius: 0.3, speed: 34 },
  "/plan": { x: 0.85, y: 0.75, radius: 0.4, speed: -40 },
  "/map": { x: 0.55, y: 0.5, radius: 0.5, speed: -36 },
  "/projects": { x: 0.72, y: 0.7, radius: 0.34, speed: 52 },
};
const ELSEWHERE = { x: 0.8, y: 0.45, radius: 0.4, speed: 40 };

export function eddyOf(section: string | null, width: number, height: number): Eddy {
  const e = EDDIES[section ?? ""] ?? ELSEWHERE;
  return { x: e.x * width, y: e.y * height, radius: e.radius * Math.min(width, height), speed: e.speed };
}

/** One step of `from` towards `to`, so a new page's current turns in and does not jump. */
export function ease(from: Eddy, to: Eddy, share = 0.03): Eddy {
  const mix = (a: number, b: number) => a + (b - a) * share;
  return {
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    radius: mix(from.radius, to.radius),
    speed: mix(from.speed, to.speed),
  };
}
