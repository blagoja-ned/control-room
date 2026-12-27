// The mathematics of the site's background: a slow current that carries one light for each recorded run. Pure
// functions and plain arrays, so it can be tested without a canvas; the drawing is src/components/backdrop/.

import type { Run } from "./snapshot";

/** What a light takes from its run: the result gives its colour, the run's length its trail. */
export interface Light {
  result: Run["result"];
  /** 0..1, the root of the run's share of the longest run (as in the Overview's ring). */
  share: number;
}

export function lightsOf(runs: readonly Run[]): Light[] {
  const longest = Math.max(1, ...runs.map((r) => r.duration_s ?? 0));
  return runs.map((r) => ({ result: r.result, share: Math.sqrt((r.duration_s ?? 0) / longest) }));
}

/** The most lights drawn at once: a longer record shows its newest runs. */
export const MOST_LIGHTS = 220;
/** How strong a light may be where text stands on the open ground, and on the free side (see `strengthAt`). */
export const DIM = 0.3;
export const BRIGHT = 0.85;

export interface Eddy {
  x: number;
  y: number;
  /** How far it reaches, in pixels. */
  radius: number;
  /** Pixels a second at its strongest; negative turns the other way. */
  speed: number;
}

// Waves of a stream function: the current is its curl, so it swirls without sources or drains, and lights neither
// pile up nor leave holes. [amplitude (px/s), x and y waves in radians per px, change per second, phase]
const WAVES = [
  [13, 0.0021, 0.0052, 0.05, 0],
  [10, -0.0043, 0.0034, 0.037, 2.1],
  [6, 0.0081, 0.0069, 0.061, 4.4],
] as const;
const DRIFT = 13; // px/s to the right: time goes on

/** The current at a point and time (seconds), in pixels a second. */
export function flowAt(x: number, y: number, t: number, eddies: readonly Eddy[]): [number, number] {
  let vx = DRIFT;
  let vy = 0;
  for (const [a, kx, ky, w, p] of WAVES) {
    const k = Math.hypot(kx, ky);
    const c = (a * Math.cos(kx * x + ky * y + w * t + p)) / k;
    vx += c * ky;
    vy -= c * kx;
  }
  for (const e of eddies) {
    const dx = (x - e.x) / e.radius;
    const dy = (y - e.y) / e.radius;
    // strongest at one radius from the middle, still in the middle, gone far outside
    const g = e.speed * Math.exp((1 - dx * dx - dy * dy) / 2);
    vx -= g * dy;
    vy += g * dx;
  }
  return [vx, vy];
}

/** Text starts at the left, so lights are dim there and grow towards the free right side. `across` is 0..1. */
export function strengthAt(across: number): number {
  const s = Math.min(1, Math.max(0, (across - 0.35) / 0.4));
  return DIM + (BRIGHT - DIM) * s * s * (3 - 2 * s);
}

/** Points kept of each light's way, and the steps between two of them. */
export const TRAIL = 30;
const EVERY = 4;
export const STEP_S = 1 / 30;

/** A small repeatable random number maker, so a picture can be made again (mulberry32). */
export function randomFrom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Drifter {
  light: Light;
  x: number;
  y: number;
  /** 0 far (small, slow) .. 1 near. */
  depth: number;
  age: number;
  life: number;
  /** The way behind it, newest point first: x, y, x, y ... */
  trail: number[];
}

/** The lights on their way. `step` moves them all by one thirtieth of a second. */
export class Current {
  readonly drifters: Drifter[];
  private steps = 0;
  private readonly random: () => number;

  constructor(
    lights: readonly Light[],
    private width: number,
    private height: number,
    seed = 7,
  ) {
    this.random = randomFrom(seed);
    this.drifters = lights.slice(-MOST_LIGHTS).map((light) => {
      const d: Drifter = { light, x: 0, y: 0, depth: this.random(), age: 0, life: 1, trail: [] };
      this.place(d);
      d.age = this.random() * d.life; // they do not all begin together
      return d;
    });
  }

  get seconds(): number {
    return this.steps * STEP_S;
  }

  /** The lights keep their place in the window, so a larger one does not leave them huddled in a corner. */
  resize(width: number, height: number): void {
    for (const d of this.drifters) {
      if (this.width > 0 && this.height > 0) {
        d.x *= width / this.width;
        d.y *= height / this.height;
      } else {
        d.x = this.random() * width;
        d.y = this.random() * height;
      }
      d.trail = []; // the way behind it was another window's
    }
    this.width = width;
    this.height = height;
  }

  private place(d: Drifter): void {
    d.x = this.random() * this.width;
    d.y = this.random() * this.height;
    d.age = 0;
    d.life = 14 + this.random() * 18;
    d.trail = [];
  }

  step(eddies: readonly Eddy[]): void {
    this.steps += 1;
    const keep = this.steps % EVERY === 0;
    for (const d of this.drifters) {
      if (keep) {
        d.trail.unshift(d.x, d.y);
        d.trail.length = Math.min(d.trail.length, 2 * Math.round(6 + d.light.share * (TRAIL - 6)));
      }
      const [vx, vy] = flowAt(d.x, d.y, this.seconds, eddies);
      const pace = (0.55 + 0.75 * d.depth) * STEP_S;
      d.x += vx * pace;
      d.y += vy * pace;
      d.age += STEP_S;
      const out = d.x < -160 || d.x > this.width + 160 || d.y < -160 || d.y > this.height + 160;
      if (out || d.age > d.life) this.place(d);
    }
  }
}

/** A light comes and goes softly: 0..1 over its life. */
export function glowOf(d: Drifter): number {
  return Math.min(1, d.age / 2, (d.life - d.age) / 2);
}
