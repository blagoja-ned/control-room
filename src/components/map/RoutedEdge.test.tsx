import { Position } from "@xyflow/react";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { RoutedEdge } from "./RoutedEdge";

const ends = {
  id: "aa->bb",
  source: "aa",
  target: "bb",
  sourceX: 0,
  sourceY: 0,
  targetX: 80,
  targetY: 100,
  sourcePosition: Position.Bottom,
  targetPosition: Position.Top,
};

// With a route and, when the layout could not be made, without one.
it.each([[[{ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 80, y: 50 }, { x: 80, y: 100 }]], [undefined]])(
  "an arrow's light runs on the arrow's own line",
  (route) => {
    const { container } = render(
      <svg>
        <RoutedEdge {...ends} data={{ route, order: 2 }} />
      </svg>,
    );
    const light = container.querySelector<SVGPathElement>(".map-light")!;
    expect(light.getAttribute("d")).toBe(container.querySelector(".react-flow__edge-path")!.getAttribute("d"));
    expect(light.getAttribute("d")).toMatch(/^M ?0[ ,]0/);
    expect(light.style.animationDelay).toBe("-3.4s"); // each arrow at another moment
  },
);
