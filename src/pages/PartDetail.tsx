import { Link, useParams } from "react-router";
import { Page } from "../components/Page";
import { Empty, SnapshotGate } from "../components/states";
import { formatTime } from "../data/format";
import { buildGraph, neighbours, type MapNode } from "../data/graph";
import { PART_ID_RE, type Snapshot } from "../data/snapshot";

function PartLinks({ parts, none }: { parts: MapNode[]; none: string }) {
  if (parts.length === 0) return <Empty>{none}</Empty>;
  return (
    <ul className="parts">
      {parts.map((p) => (
        <li key={p.id} data-state={p.state}>
          <Link to={`/parts/${p.id}`}>{p.name}</Link>: <span className="health">{p.state}</span>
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
      <p className="step-title">{part.name}</p>
      <dl className="details parts">
        <dt>Kind</dt>
        <dd>{part.kind}</dd>
        <dt>Health</dt>
        <dd data-state={part.state}>
          <span className="health">{part.state}</span>
        </dd>
        <dt>Read</dt>
        <dd>{part.read_at === null ? "not read in this snapshot" : formatTime(part.read_at)}</dd>
      </dl>
      <h2>Sends data to</h2>
      <PartLinks parts={sendsTo} none="It sends data to no other part." />
      <h2>Gets data from</h2>
      <PartLinks parts={getsFrom} none="It gets data from no other part." />
      <p>
        <Link to="/map">The whole map</Link>
      </p>
    </>
  );
}

export function PartDetail() {
  const partId = useParams().partId ?? "";
  // Only a part id's own form is repeated in the heading; any other text in the address is not shown.
  const title = PART_ID_RE.test(partId) ? `Part ${partId}` : "Part";
  return (
    <Page title={title} className="detail">
      <SnapshotGate>{(snapshot) => <PartBody snapshot={snapshot} partId={partId} />}</SnapshotGate>
    </Page>
  );
}
