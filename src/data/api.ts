import { parseSnapshot, SnapshotError, type Snapshot } from "./snapshot";

// Where the app reads the latest snapshot. MSW answers this address with the recorded fixture (development, tests and
// the demo); a build with a database reads its newest row instead (database.ts, set in main.tsx).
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

let source: SnapshotSource = fromServer;

/** Replaces the server as the source (the database, or the demo when no service worker can run); null puts it back. */
export function setSnapshotSource(next: SnapshotSource | null): void {
  source = next ?? fromServer;
}

/** Gets the latest snapshot and checks its form; a screen only ever sees a checked snapshot. */
export async function fetchSnapshot(signal?: AbortSignal): Promise<Snapshot> {
  return parseSnapshot(await source(signal));
}
