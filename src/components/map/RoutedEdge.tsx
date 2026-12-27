import { BaseEdge, getBezierPath, type Edge, type EdgeProps } from "@xyflow/react";
import type { Point } from "../../data/graph";
import { routePath } from "../../data/route";

export type RoutedFlowEdge = Edge<{ route?: Point[] }, "routed">;

/** An arrow along the layout's route, so it never runs under a part it does not join; else a plain curve. */
export function RoutedEdge({ id, data, markerEnd, style, ...ends }: EdgeProps<RoutedFlowEdge>) {
  const path = data?.route ? routePath(data.route) : getBezierPath(ends)[0];
  return <BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} />;
}
