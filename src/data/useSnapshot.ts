import { QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { useIsDemo } from "../auth/session";
import { fetchSnapshot, NoSnapshotError, type SnapshotOrigin } from "./api";
import { SnapshotError, type Snapshot } from "./snapshot";

// The system pushes a snapshot several times a day; one older than this is shown with a stale-data notice.
export const STALE_AFTER_MS = 6 * 60 * 60 * 1000;
const REFRESH_MS = 5 * 60 * 1000;

/** The start of both snapshots' keys: with it, a query filter means the two of them. */
export const snapshotKey = ["snapshot"] as const;
/** The recorded and the live snapshot never share a place in the cache, so neither can be shown as the other. */
export const snapshotKeyOf = (origin: SnapshotOrigin) => [...snapshotKey, origin] as const;

/** True when the snapshot was taken more than STALE_AFTER_MS before `now` (or its time cannot be read). */
export function isOld(asOf: string, now: number): boolean {
  const taken = Date.parse(asOf);
  return Number.isNaN(taken) || now - taken > STALE_AFTER_MS;
}

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // A snapshot out of its form, or none yet, will not mend itself on a second try; a network error might.
        retry: (failures, error) =>
          !(error instanceof SnapshotError) && !(error instanceof NoSnapshotError) && failures < 2,
        staleTime: REFRESH_MS,
      },
    },
  });
}

const snapshotQuery = (origin: SnapshotOrigin) =>
  queryOptions({
    queryKey: snapshotKeyOf(origin),
    queryFn: ({ signal }) => fetchSnapshot(origin, signal),
  });

/** A visitor of the demo sees the recorded snapshot, a signed-in user the live one. */
const useOrigin = (): SnapshotOrigin => (useIsDemo() ? "recorded" : "live");

export function useSnapshot() {
  return useQuery({ ...snapshotQuery(useOrigin()), refetchInterval: REFRESH_MS });
}

/** The snapshot if a page has loaded one, without asking for it: the background never makes a request of its own. */
export function useKnownSnapshot(): Snapshot | undefined {
  return useQuery({ ...snapshotQuery(useOrigin()), enabled: false }).data;
}
