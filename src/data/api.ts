import { parseSnapshot, SnapshotError, type Snapshot } from "./snapshot";

// Where the app reads the latest snapshot. MSW answers this address with the recorded fixture (development, tests and
// the demo); in a build with a database, signed-in users read its newest row instead (database.ts, set in main.tsx).
export const SNAPSHOT_PATH = "/api/snapshot";

/** The server answered, but not with 2xx. */
export class HttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`the server answered ${status}`);
    this.name = "HttpError";
    this.status = status;
  }
}

/** The source answered, and it holds no snapshot yet: nothing is broken, the system has not sent one. */
export class NoSnapshotError extends Error {
  constructor() {
    super("no snapshot has arrived yet");
    this.name = "NoSnapshotError";
  }
}

/** Where a snapshot's raw data comes from, before its check. */
export type SnapshotSource = (signal?: AbortSignal) => Promise<unknown>;

async function fromServer(signal?: AbortSignal): Promise<unknown> {
  // An absolute URL: fetch outside a page (the tests) has no base to resolve a bare path against.
  const url = new URL(SNAPSHOT_PATH, window.location.origin);
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new HttpError(response.status);
  try {
    return await response.json();
  } catch (error) {
    // A static host answers an unknown address with the app's own page: an answer, but not a snapshot.
    if (error instanceof Error && error.name === "SyntaxError") throw new SnapshotError("the answer itself, which is not JSON");
    throw error;
  }
}

/**
 * Which of the two snapshots a page shows: the system's newest one, or the demo's recorded one. A build may have both
 * (a demo beside the sign-in), so each has its own source here and its own place in the cache (useSnapshot.ts).
 */
export type SnapshotOrigin = "live" | "recorded";

const sources: Record<SnapshotOrigin, SnapshotSource> = { live: fromServer, recorded: fromServer };

/** Replaces the server as a source (the database; or the bundle, when no service worker can run); null puts it back. */
export function setSnapshotSource(origin: SnapshotOrigin, next: SnapshotSource | null): void {
  sources[origin] = next ?? fromServer;
}

/** Gets a snapshot and checks its form; a screen only ever sees a checked snapshot. */
export async function fetchSnapshot(origin: SnapshotOrigin, signal?: AbortSignal): Promise<Snapshot> {
  return parseSnapshot(await sources[origin](signal));
}
