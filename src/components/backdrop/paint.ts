import { glowOf, strengthAt, type Current } from "../../data/currents";
import type { Run } from "../../data/snapshot";

type Result = Run["result"];
export type Palette = Record<Result, string>;

/** The colours of the results, read from the stylesheet once, so tokens.css stays the only place that names them. */
export function readPalette(el: Element): Palette {
  const css = getComputedStyle(el);
  const token = (name: string) => css.getPropertyValue(name).trim();
  return {
    done: token("--text"),
    stopped: token("--warning"),
    failed: token("--down"),
    "no step": token("--control"),
  };
}

const BANDS = 5; // a trail fades out in this many parts
const LEVELS = 6; // and strengths are rounded to this many, so that many lines share one stroke

/**
 * One picture of the current. Lines of the same colour, strength and width are gathered into one path first: a few
 * dozen strokes for some thousand short lines, which is what keeps it cheap.
 */
export function paint(ctx: CanvasRenderingContext2D, current: Current, palette: Palette, width: number, height: number) {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = "butt"; // round ends would lie over each other and show as beads
  const lines = new Map<string, { colour: string; alpha: number; wide: number; path: Path2D }>();
  for (const d of current.drifters) {
    const strength = glowOf(d) * strengthAt(d.x / width) * (0.45 + 0.55 * d.depth);
    if (strength <= 0.02) continue;
    const colour = palette[d.light.result];
    const wide = d.depth > 0.8 ? 2.2 : d.depth > 0.4 ? 1.4 : 0.9;
    const points = d.trail.length / 2;
    let x = d.x;
    let y = d.y;
    for (let i = 0; i < points; i++) {
      const fade = 1 - Math.floor((i / points) * BANDS) / BANDS;
      const level = Math.ceil(strength * fade * LEVELS);
      const key = `${colour} ${level} ${wide}`;
      let line = lines.get(key);
      if (!line) lines.set(key, (line = { colour, alpha: level / LEVELS, wide, path: new Path2D() }));
      line.path.moveTo(x, y);
      x = d.trail[2 * i];
      y = d.trail[2 * i + 1];
      line.path.lineTo(x, y);
    }
    // the light itself; the near ones are larger and softer, as things close to a lens are
    ctx.fillStyle = colour;
    if (d.depth > 0.8) {
      ctx.globalAlpha = strength * 0.5;
      ctx.drawImage(glowIn(colour), d.x - GLOW, d.y - GLOW);
    }
    ctx.globalAlpha = strength;
    disc(ctx, d.x, d.y, 0.9 + 1.5 * d.depth);
  }
  for (const { colour, alpha, wide, path } of lines.values()) {
    ctx.strokeStyle = colour;
    ctx.globalAlpha = alpha * 0.6;
    ctx.lineWidth = wide;
    ctx.stroke(path);
  }
  ctx.globalAlpha = 1;
}

const GLOW = 14; // the glow's radius
const glows = new Map<string, HTMLCanvasElement>();

/** A soft round glow in a colour, drawn once and then copied: a gradient for each light and picture would be slow. */
function glowIn(colour: string): HTMLCanvasElement {
  let glow = glows.get(colour);
  if (!glow) {
    glow = document.createElement("canvas");
    glow.width = glow.height = 2 * GLOW;
    const ctx = glow.getContext("2d");
    if (ctx) {
      // a gradient from the colour to nothing, made by erasing: the colour stays whatever the stylesheet wrote
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, 2 * GLOW, 2 * GLOW);
      const fade = ctx.createRadialGradient(GLOW, GLOW, 0, GLOW, GLOW, GLOW);
      for (let i = 0; i <= 8; i++) fade.addColorStop(i / 8, `rgb(0 0 0 / ${(1 - i / 8) ** 2.4})`);
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, 2 * GLOW, 2 * GLOW);
    }
    glows.set(colour, glow);
  }
  return glow;
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}
