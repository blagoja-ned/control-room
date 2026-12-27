import { lazy, Suspense } from "react";
import { Page } from "../components/Page";
import { Loading, SnapshotGate } from "../components/states";

// The map's code (React Flow, and the layout engine it loads in turn) is fetched when the map is first opened, so
// the other pages do not wait for it.
const MapBody = lazy(() => import("../components/map/MapBody").then((m) => ({ default: m.MapBody })));

export function PartsMap() {
  return (
    <Page
      title="Map"
      lead="The programs the system is made of and how they work together. Choose a part to read what it does, or follow one job through the system below."
    >
      <SnapshotGate>
        {(snapshot) => (
          <Suspense fallback={<Loading what="the map" />}>
            <MapBody snapshot={snapshot} />
          </Suspense>
        )}
      </SnapshotGate>
    </Page>
  );
}
