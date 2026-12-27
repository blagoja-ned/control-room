import "@xyflow/react/dist/style.css";
import "../../styles/map.css";
import { Background, Controls, ReactFlow } from "@xyflow/react";
import { useId, useMemo, useState, type FocusEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import type { FlowMarks } from "../../data/flows";
import type { PartGraph } from "../../data/graph";
import { cursorFor, focusCursor, isMapKey, moveCursor, type Cursor } from "../../data/mapKeys";
import { PartNode } from "./PartNode";
import { toFlow } from "./toFlow";

const nodeTypes = { part: PartNode };

/** The part a key or focus event came from: React Flow's wrapper of a part, which is what takes the focus. */
function partIdOf(target: EventTarget): string | undefined {
  return target instanceof HTMLElement && target.classList.contains("react-flow__node") ? target.dataset.id : undefined;
}

/** The drawn map: React Flow with one Tab stop, the arrow keys along the flows, and a click or Enter to open a part. */
export function MapCanvas({ graph, marks }: { graph: PartGraph; marks?: FlowMarks }) {
  const navigate = useNavigate();
  const helpId = useId();
  // the cursor as last set; `cursorFor` fits it to the graph drawn now (a part that left the map gives way)
  const [kept, setKept] = useState<Cursor>();
  const [said, setSaid] = useState("");
  const cursor = useMemo(() => cursorFor(graph, kept), [graph, kept]);
  const active = cursor?.active;
  const flow = useMemo(() => toFlow(graph, active, helpId, marks), [graph, active, helpId, marks]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const id = partIdOf(e.target);
    if (id === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter") {
      e.preventDefault();
      void navigate(`/parts/${id}`);
      return;
    }
    if (!isMapKey(e.key)) return;
    const from = focusCursor(graph, kept, id);
    if (!from) return;
    e.preventDefault(); // the arrow keys move the focus, not the page
    const move = moveCursor(graph, from, e.key);
    setKept(move.cursor);
    setSaid(move.say);
    if (move.cursor.active !== id) {
      const canvas = e.currentTarget;
      const parts = [...canvas.querySelectorAll<HTMLElement>(".react-flow__node")];
      parts.find((el) => el.dataset.id === move.cursor.active)?.focus();
    }
  };
  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const id = partIdOf(e.target);
    // an update function, so the focus a key's move causes keeps that move's group
    if (id !== undefined) setKept((k) => focusCursor(graph, k, id));
  };

  return (
    <>
      <p className="visually-hidden" aria-live="polite" data-testid="map-said">
        {said}
      </p>
      <div className="map-canvas" data-testid="map-canvas" onKeyDown={onKeyDown} onFocus={onFocus}>
        <ReactFlow
          aria-label="Map of the parts"
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          edgesFocusable={false}
          onNodeClick={(_, node) => void navigate(`/parts/${node.id}`)}
          fitView
          colorMode="dark"
          minZoom={0.3}
          maxZoom={2}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <p id={helpId} className="muted map-keys-help">
        With the keyboard: Tab goes to one part of the map; the Down arrow follows a flow to a part it sends to, the
        Up arrow to a part that sends to it; the Left and Right arrows go to the other parts of that same step; Home
        and End go to the first and last part; Enter opens the part.
      </p>
    </>
  );
}
