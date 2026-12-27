// Supabase Edge Function "snapshot" (Deno). It wires logic.ts to the project's database. SNAPSHOT_SECRET is the
// exporter's own secret, set by the owner as the function's secret; the exporter's copy is held by the system's broker.
// Not built or run on the system's VM: the owner deploys it, without Supabase's JWT check (it does its own).

import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import { serviceKey } from "../_shared/serviceKey.ts";
import { handle, type SnapshotStore } from "./logic.ts";

const key = serviceKey(Deno.env.get("SUPABASE_SECRET_KEYS"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const store: SnapshotStore = {
  async insert(snapshot) {
    const { error } = await db.from("snapshots").insert({ as_of: snapshot.as_of, body: snapshot });
    if (!error) return "stored";
    if (error.code === "23505") return "already"; // Postgres: unique_violation
    throw new Error("insert failed");
  },
};

Deno.serve((request) => handle(request, store, Deno.env.get("SNAPSHOT_SECRET") ?? "", Date.now()));
