import type { Point } from "./graph";

/** An SVG path along the points with its corners rounded; a short stretch gets a smaller radius, so none overlap. */
export function routePath(points: readonly Point[], radius = 22): string {
  const [first, ...rest] = points;
  if (first === undefined) return "";
  const parts = [`M ${first.x} ${first.y}`];
  let before = first;
  rest.forEach((corner, i) => {
    const after = rest[i + 1];
    if (after === undefined) {
      parts.push(`L ${corner.x} ${corner.y}`);
      return;
    }
    const into = towards(corner, before, radius);
    const out = towards(corner, after, radius);
    parts.push(`L ${into.x} ${into.y}`, `Q ${corner.x} ${corner.y} ${out.x} ${out.y}`);
    before = corner;
  });
  return parts.join(" ");
}

/** The point `distance` from `from` on the way to `to`, but never past the middle. */
function towards(from: Point, to: Point, distance: number): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const share = length === 0 ? 0 : Math.min(distance / length, 0.5);
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}
