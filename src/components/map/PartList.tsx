import { Link } from "react-router";
import type { PartGraph } from "../../data/graph";
import { partAbout, STATE_LABELS } from "../../data/words";

/** The map in text: every part, its health and what it uses. */
export function PartList({ graph }: { graph: PartGraph }) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  return (
    <ul className="parts map-list" aria-labelledby="map-list-title">
      {graph.nodes.map((n) => {
        const to = graph.edges.filter((e) => e.source === n.id).map((e) => byId.get(e.target)!.name);
        return (
          <li key={n.id} data-state={n.state}>
            <Link to={`/parts/${n.id}`}>{n.name}</Link>: <span className="health">{STATE_LABELS[n.state]}</span>
            {to.length > 0 ? `; uses ${to.join(", ")}` : "; uses no other part"}
            {partAbout(n.id) && <span className="muted part-about">{partAbout(n.id)}</span>}
          </li>
        );
      })}
    </ul>
  );
}
