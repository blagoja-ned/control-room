import { useId } from "react";
import { flowSay, type FlowOnMap, type FlowView } from "../../data/flows";
import type { PartGraph } from "../../data/graph";

/**
 * The flow picker: a flow is chosen from a list and walked with Previous and Next; the choice and the step
 * live in the address (`?flow=..&step=..`), so a step can be linked to and the Back button goes back a step. The
 * steps are also listed in text, the current one marked, and each new step is said in a polite live region.
 */
export function FlowPicker({
  graph,
  shown,
  missing,
  view,
  onChange,
}: {
  graph: PartGraph;
  shown: FlowOnMap[];
  missing: number;
  view: FlowView | null;
  onChange: (next: { flow: string; step: number } | null) => void;
}) {
  const names = new Map(graph.nodes.map((n) => [n.id, n.name]));
  const selectId = useId();
  if (shown.length === 0 && missing === 0) return null;
  return (
    <div className="map-flows">
      <h2 id="map-flows-title">Follow one job through the system</h2>
      <p className="muted">A flow is the way one job takes from part to part. Choose one and walk it step by step.</p>
      {shown.length > 0 && (
        <p>
          <label htmlFor={selectId}>Show a flow </label>
          <select
            id={selectId}
            value={view?.flow.id ?? ""}
            onChange={(e) => onChange(e.target.value ? { flow: e.target.value, step: 1 } : null)}
          >
            <option value="">none</option>
            {shown.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>{" "}
          {/* at either end a button is switched off with aria-disabled, which leaves the keyboard's focus on it */}
          {view && (
            <>
              <button
                type="button"
                aria-disabled={view.step <= 1}
                onClick={() => view.step > 1 && onChange({ flow: view.flow.id, step: view.step - 1 })}
              >
                Previous step
              </button>{" "}
              <button
                type="button"
                aria-disabled={view.step >= view.flow.steps.length}
                onClick={() => view.step < view.flow.steps.length && onChange({ flow: view.flow.id, step: view.step + 1 })}
              >
                Next step
              </button>
            </>
          )}
        </p>
      )}
      {missing > 0 && (
        <p className="muted">
          {missing} {missing === 1 ? "flow is" : "flows are"} not offered: a step’s arrow is not on this map.
        </p>
      )}
      <p aria-live="polite" data-testid="flow-said">
        {view ? flowSay(graph, view) : ""}
      </p>
      {view && (
        <ol className="map-flow-steps" aria-label={`Steps of the flow: ${view.flow.name}`}>
          {view.flow.steps.map((s, i) => (
            <li
              key={i}
              aria-current={i + 1 === view.step ? "step" : undefined}
              className={i + 1 < view.step ? "flow-done" : i + 1 === view.step ? "flow-current" : undefined}
            >
              {names.get(s.from)} to {names.get(s.to)}: {s.says}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
