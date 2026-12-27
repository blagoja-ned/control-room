import { QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { fetchSnapshot, NoSnapshotError } from "./api";
import { SnapshotError, type Snapshot } from "./snapshot";

// The system pushes a snapshot several times a day; one older than this is shown with a stale-data notice.
export const STALE_AFTER_MS = 6 * 60 * 60 * 1000;
const REFRESH_MS = 5 * 60 * 1000;

export const snapshotKey = ["snapshot"] as const;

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

const snapshotQuery = queryOptions({
  queryKey: snapshotKey,
  queryFn: ({ signal }) => fetchSnapshot(signal),
});

export function useSnapshot() {
  return useQuery({ ...snapshotQuery, refetchInterval: REFRESH_MS });
}

/** The snapshot if a page has loaded one, without asking for it: the background never makes a request of its own. */
export function useKnownSnapshot(): Snapshot | undefined {
  return useQuery({ ...snapshotQuery, enabled: false }).data;
}
