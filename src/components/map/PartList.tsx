import { Link } from "react-router";
import type { PartGraph } from "../../data/graph";

/** The map in text: every part, its health and what it sends to. */
export function PartList({ graph }: { graph: PartGraph }) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  return (
    <ul className="parts map-list" aria-labelledby="map-list-title">
      {graph.nodes.map((n) => {
        const to = graph.edges.filter((e) => e.source === n.id).map((e) => byId.get(e.target)!.name);
        return (
          <li key={n.id} data-state={n.state}>
            <Link to={`/parts/${n.id}`}>{n.name}</Link> <span className="muted">({n.kind})</span>:{" "}
            <span className="health">{n.state}</span>
            {to.length > 0 ? `; sends to ${to.join(", ")}` : "; sends to no other part"}
          </li>
        );
      })}
    </ul>
  );
}
