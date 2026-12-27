import { Link, useParams } from "react-router";
import { Page } from "../components/Page";
import { Empty, SnapshotGate } from "../components/states";
import { formatTime } from "../data/format";
import { buildGraph, neighbours, type MapNode } from "../data/graph";
import type { Snapshot } from "../data/snapshot";
import { PART_KIND_LABELS, PARTS, partAbout, STATE_LABELS } from "../data/words";

function PartLinks({ parts, none }: { parts: MapNode[]; none: string }) {
  if (parts.length === 0) return <Empty>{none}</Empty>;
  return (
    <ul className="parts">
      {parts.map((p) => (
        <li key={p.id} data-state={p.state}>
          <Link to={`/parts/${p.id}`}>{p.name}</Link>: <span className="health">{STATE_LABELS[p.state]}</span>
        </li>
      ))}
    </ul>
  );
}

function PartBody({ snapshot, partId }: { snapshot: Snapshot; partId: string }) {
  const part = snapshot.parts.find((p) => p.id === partId);
  if (part === undefined) {
    return (
      <Empty>
        No part with this id is in this snapshot. <Link to="/map">See the map</Link>.
      </Empty>
    );
  }
  const { sendsTo, getsFrom } = neighbours(buildGraph(snapshot), partId);
  return (
    <>
      <p className="step-title">{partAbout(part.id) ?? part.name}</p>
      <dl className="details parts">
        <dt>Kind</dt>
        <dd>{PART_KIND_LABELS[part.kind]}</dd>
        <dt>Health</dt>
        <dd data-state={part.state}>
          <span className="health">{STATE_LABELS[part.state]}</span>
        </dd>
        <dt>Last checked</dt>
        <dd>{part.read_at === null ? "the site has no reading for this part" : formatTime(part.read_at)}</dd>
      </dl>
      <h2>Uses these parts</h2>
      <PartLinks parts={sendsTo} none="It uses no other part." />
      <h2>Is used by these parts</h2>
      <PartLinks parts={getsFrom} none="No other part uses it." />
      <p>
        <Link to="/map">The whole map</Link>
      </p>
    </>
  );
}

export function PartDetail() {
  const partId = useParams().partId ?? "";
  // Only a known part's name is the heading; any other text in the address is not shown.
  const title = Object.hasOwn(PARTS, partId) ? PARTS[partId].name : "Part";
  return (
    <Page title={title} lead="One part of the system: what it is for, whether it works, and which parts it works with." detail>
      <SnapshotGate>{(snapshot) => <PartBody snapshot={snapshot} partId={partId} />}</SnapshotGate>
    </Page>
  );
}
