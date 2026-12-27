import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError, NoSnapshotError, type SnapshotSource } from "./api";

// The database as the source of the latest snapshot: the newest row of the `snapshots` table
// (supabase/migrations/0001_snapshots.sql). Row-level security gives rows to signed-in users only; the Supabase
// client sends the session with each request. The row's body is checked by fetchSnapshot like any other source's.

export const SNAPSHOTS_TABLE = "snapshots";

export function databaseSource(sb: Pick<SupabaseClient, "from">): SnapshotSource {
  return async (signal) => {
    const newest = sb.from(SNAPSHOTS_TABLE).select("body").order("as_of", { ascending: false }).limit(1);
    const { data, error, status } = await (signal ? newest.abortSignal(signal) : newest);
    // Without an answer (no network) the client gives status 0. The error's own text is not passed on.
    if (error) throw status > 0 ? new HttpError(status) : new Error("the database could not be reached");
    const row = data[0];
    if (!row) throw new NoSnapshotError();
    return row.body;
  };
}
