import { parseSnapshot, type Snapshot } from "./snapshot";

// Where the app reads the latest snapshot. MSW answers it with the recorded fixture (in development and tests);
// the database takes its place in a later step.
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

/** Fetches the latest snapshot and checks its form; a screen only ever sees a checked snapshot. */
export async function fetchSnapshot(signal?: AbortSignal): Promise<Snapshot> {
  // An absolute URL: fetch outside a page (the tests) has no base to resolve a bare path against.
  const url = new URL(SNAPSHOT_PATH, window.location.origin);
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new HttpError(response.status);
  return parseSnapshot(await response.json());
}
