import { useEffect, useMemo, useState } from "react";
import type { PartGraph } from "../../data/graph";
import { layoutGraph } from "../../data/layout";
import { keepPlaces, sameShape } from "../../data/stable";

type Placed = { status: "pending" } | { status: "done" | "failed"; graph: PartGraph };
type Made = { from: PartGraph; placed: Placed };

/**
 * The graph with ELK's positions once they are made; on a failure, the graph with part 1's grid. Part 3 (plan
 * NC1p3): the places of the last map ELK made are kept for every part whose flows did not change. A new snapshot
 * with the same parts and flows (only health or names changed) needs no new layout at all; one with other parts or
 * flows is laid out again and its unchanged parts put back where they were. `previous` is that last map, drawn
 * while the new one is being made.
 */
export function useLayout(graph: PartGraph): { placed: Placed; previous?: PartGraph } {
  const [made, setMade] = useState<Made | null>(null);
  const lastDone = made?.placed.status === "done" ? made.placed.graph : undefined;
  const reused = useMemo(
    () =>
      made && made.from !== graph && lastDone && sameShape(lastDone, graph) ? keepPlaces(lastDone, graph) : undefined,
    [made, lastDone, graph],
  );
  const needsLayout = reused === undefined;
  useEffect(() => {
    if (!needsLayout) return;
    let live = true;
    layoutGraph(graph).then(
      (laidOut) =>
        live &&
        setMade((m) => ({
          from: graph,
          placed: {
            status: "done",
            graph: keepPlaces(m?.placed.status === "done" ? m.placed.graph : undefined, laidOut),
          },
        })),
      () => live && setMade({ from: graph, placed: { status: "failed", graph } }),
    );
    return () => {
      live = false;
    };
  }, [graph, needsLayout]);
  if (reused) return { placed: { status: "done", graph: reused } };
  // a layout made for an older graph is never drawn as the newer one's
  if (made && made.from === graph) return { placed: made.placed };
  return { placed: { status: "pending" }, previous: lastDone };
}
