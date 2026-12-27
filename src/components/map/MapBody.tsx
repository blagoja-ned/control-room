import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { flowMarks, flowsOnMap, readFlowView, writeFlowView } from "../../data/flows";
import { buildGraph } from "../../data/graph";
import { PART_STATES, type Snapshot } from "../../data/snapshot";
import { STATE_LABELS } from "../../data/words";
import { Empty, Loading } from "../states";
import { FlowPicker } from "./FlowPicker";
import { MapCanvas } from "./MapCanvas";
import { PartList } from "./PartList";
import { useLayout } from "./useLayout";

/**
 * The architecture map: the parts and their flows from the snapshot, placed by ELK (or on a simple grid of layers if
 * that fails), each part with its health as a colour and a word. A click or Enter opens a part; the arrow keys follow
 * the flows; a named flow can be walked step by step. The list below the map says the same in text, for a screen
 * reader and for anyone who prefers it; it shows at once, while the layout is still being made.
 */
export function MapBody({ snapshot }: { snapshot: Snapshot }) {
  const graph = useMemo(() => buildGraph(snapshot), [snapshot]);
  const { placed, previous } = useLayout(graph);
  const shown = placed.status === "pending" ? previous : placed.graph;
  const [params, setParams] = useSearchParams();
  const flows = useMemo(() => flowsOnMap(graph), [graph]);
  const view = readFlowView(params, flows.shown);
  // a flow object is the same while the graph is (flowsOnMap is memoized), so the marks change only with a step
  const flowOn = view?.flow;
  const step = view?.step ?? 0;
  const marks = useMemo(() => (flowOn ? flowMarks(graph, { flow: flowOn, step }) : undefined), [graph, flowOn, step]);
  if (graph.nodes.length === 0) return <Empty>No parts in this snapshot.</Empty>;
  return (
    <>
      <p className="map-legend">
        <span>The ring of a part shows whether it is</span>
        {PART_STATES.map((s) => (
          <span key={s} className="map-key" data-state={s}>
            {STATE_LABELS[s]}
          </span>
        ))}
      </p>
      <p className="muted">An arrow goes from a part to a part it uses: to ask it, to read from it or to write to it.</p>
      {graph.skipped > 0 && (
        <p className="muted">
          {graph.skipped} {graph.skipped === 1 ? "flow" : "flows"} of the snapshot not drawn (a repeat, a part to
          itself, or an end that is not a part).
        </p>
      )}
      {placed.status === "pending" &&
        (previous ? (
          <p role="status" className="muted">
            Placing the parts that changed; the map below is the one drawn before.
          </p>
        ) : (
          <Loading what="the map’s layout" />
        ))}
      {placed.status === "failed" && (
        <p role="status" className="state state-stale">
          The automatic layout could not be made, so the parts are shown on a simple grid of layers.
        </p>
      )}
      <FlowPicker
        graph={graph}
        shown={flows.shown}
        missing={flows.missing}
        view={view}
        onChange={(next) => setParams(writeFlowView(params, next), { preventScrollReset: true })}
      />
      {/* one place in the tree for the canvas, so a new layout moves the parts without redrawing the canvas */}
      {shown && <MapCanvas graph={shown} marks={marks} />}
      <h2 id="map-list-title">The parts in text</h2>
      <PartList graph={graph} />
    </>
  );
}
