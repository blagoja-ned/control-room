import { MarkerType } from "@xyflow/react";
import type { FlowMarks } from "../../data/flows";
import { NODE_HEIGHT, NODE_WIDTH, type PartGraph } from "../../data/graph";
import { partNodeLabel } from "../../data/mapKeys";
import type { PartFlowNode } from "./PartNode";
import type { RoutedFlowEdge } from "./RoutedEdge";

// An arrow's head takes the colour of its line (map.css). It is drawn apart from the line, so it needs its own.
const HEAD_COLOURS = { current: "var(--copper)", done: "var(--text)", other: "var(--control)" } as const;

/**
 * React Flow's input. Each part is a link named in words (`partNodeLabel`); only `active` is a Tab stop (the others
 * are reached with the arrow keys), and each is described by the map's keyboard help (`helpId`). With a flow
 * picked (`marks`), each part and arrow carries a class that says whether the flow is at it now, has passed it, or
 * does not touch it; the current arrow moves.
 */
export function toFlow(
  graph: PartGraph,
  active?: string,
  helpId?: string,
  marks?: FlowMarks,
): { nodes: PartFlowNode[]; edges: RoutedFlowEdge[] } {
  const names = new Map(graph.nodes.map((n) => [n.id, n.name]));
  const nodes = graph.nodes.map(
    (n): PartFlowNode => ({
      id: n.id,
      type: "part",
      position: { x: n.x, y: n.y },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      data: { name: n.name, kind: n.kind, state: n.state },
      ...(marks && { className: `flow-${marks.nodes.get(n.id) ?? "other"}` }),
      ariaLabel: partNodeLabel(graph, n),
      ariaRole: "link",
      domAttributes: {
        tabIndex: n.id === active ? 0 : -1,
        "aria-roledescription": undefined,
        "aria-describedby": helpId,
      },
    }),
  );
  const edges = graph.edges.map(
    (e, order): RoutedFlowEdge => ({
      id: e.id,
      type: "routed",
      data: { route: e.route, order },
      source: e.source,
      target: e.target,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        markerUnits: "userSpaceOnUse", // the same size on a thick line as on a thin one
        width: 22,
        height: 22,
        color: HEAD_COLOURS[marks?.edges.get(e.id) ?? "other"],
      },
      ...(marks && {
        className: `flow-${marks.edges.get(e.id) ?? "other"}`,
        animated: marks.edges.get(e.id) === "current",
      }),
      ariaLabel: `flow from ${names.get(e.source)} to ${names.get(e.target)}`,
    }),
  );
  return { nodes, edges };
}
