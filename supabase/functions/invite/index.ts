// Supabase Edge Function "invite" (Deno). It wires logic.ts to the project's database and Auth with the
// key Supabase gives the function itself (_shared/serviceKey.ts); that key never leaves Supabase and is not in this
// repository. SITE_ORIGIN is the site's address (e.g. https://<name>.pages.dev),
// set by the owner as the function's secret. Not built or run on the system's VM: the owner deploys it (C2).

import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import { serviceKey } from "../_shared/serviceKey.ts";
import { handle, type InviteStore } from "./logic.ts";

const url = Deno.env.get("SUPABASE_URL") ?? "";
const key = serviceKey(Deno.env.get("SUPABASE_SECRET_KEYS"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const siteOrigin = Deno.env.get("SITE_ORIGIN") ?? "";

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const now = () => new Date().toISOString();

const store: InviteStore = {
  async isUsable(keyHash) {
    const { data, error } = await db
      .from("invite_keys")
      .select("id")
      .eq("key_hash", keyHash)
      .is("used_at", null)
      .gt("expires_at", now())
      .maybeSingle();
    if (error) throw new Error("read failed");
    return data !== null;
  },
  async claim(keyHash) {
    // One UPDATE whose WHERE matches only an unused, unexpired key: of two requests at once, one gets the row.
    const { data, error } = await db
      .from("invite_keys")
      .update({ used_at: now() })
      .eq("key_hash", keyHash)
      .is("used_at", null)
      .gt("expires_at", now())
      .select("id");
    if (error) throw new Error("claim failed");
    return data && data.length === 1 ? (data[0].id as string) : null;
  },
  async release(id) {
    const { error } = await db.from("invite_keys").update({ used_at: null }).eq("id", id).is("used_by", null);
    if (error) throw new Error("release failed");
  },
  async finish(id, userId) {
    const { error } = await db.from("invite_keys").update({ used_by: userId }).eq("id", id);
    if (error) throw new Error("finish failed");
  },
  async createUser(email, password) {
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (!error && data.user) return { userId: data.user.id };
    // Supabase Auth's error codes (from its documentation, read from memory: check them when deploying).
    if (error?.code === "email_exists" || error?.code === "user_already_exists") return { problem: "taken" };
    if (error?.code === "weak_password") return { problem: "weak" };
    return { problem: "other" };
  },
};

Deno.serve((request) => handle(request, store, siteOrigin));
