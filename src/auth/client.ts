import type { SupabaseClient } from "@supabase/supabase-js";
import type { SnapshotSource } from "../data/api";
import { databaseSource } from "../data/database";

// What the app needs from its sign-in service. The screens see only this interface, so the tests give them a fake
// and the app gives them Supabase (createSupabaseAuth below). Nothing here holds a key: the project URL and its
// anon key come from the environment at build time, and both are public by design (they ship inside the site).

/** The signed-in session, as far as the screens need it. The token stays inside the Supabase client. */
export interface AuthSession {
  readonly userId: string;
}

export type SignInResult = "ok" | "credentials" | "unavailable";
/** The invite function's answer to a key: usable now, not usable (unknown, used or expired), or no answer. */
export type InviteCheck = "valid" | "invalid" | "unavailable";
export type InviteRedeem = "created" | "invalid" | "taken" | "weak" | "unavailable";

export interface AuthClient {
  getSession(): Promise<AuthSession | null>;
  /** Calls `listener` on every change of the session; returns the function that stops it. */
  onChange(listener: (session: AuthSession | null) => void): () => void;
  signIn(email: string, password: string): Promise<SignInResult>;
  signOut(): Promise<void>;
  checkInvite(key: string): Promise<InviteCheck>;
  redeemInvite(key: string, email: string, password: string): Promise<InviteRedeem>;
}

/** The name of the server function that checks and spends invite keys (`supabase/functions/invite`). */
export const INVITE_FUNCTION = "invite";

/** A key as the invite function makes it: 24 random bytes in base64url, 32 characters. */
export const INVITE_KEY_FORM = /^[A-Za-z0-9_-]{32}$/;
/** A plain e-mail form: something@something.something, no spaces; the invite function checks the same. */
export const EMAIL_FORM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const EMAIL_MAX = 254;
export const PASSWORD_MIN = 12;
/** Supabase's password hash reads at most 72 bytes; a longer password would be cut without a word. */
export const PASSWORD_MAX_BYTES = 72;

function toSession(session: { user: { id: string } } | null): AuthSession | null {
  return session ? { userId: session.user.id } : null;
}

const INVITE_CHECKS: readonly InviteCheck[] = ["valid", "invalid"];
const INVITE_REDEEMS: readonly InviteRedeem[] = ["created", "invalid", "taken", "weak"];

/** Reads `{ "result": ... }` from the invite function; anything else (an error, another shape) is "unavailable". */
function readResult<T extends string>(data: unknown, error: unknown, allowed: readonly T[]): T | "unavailable" {
  if (error || typeof data !== "object" || data === null) return "unavailable";
  const result = (data as { result?: unknown }).result;
  return allowed.includes(result as T) ? (result as T) : "unavailable";
}

/** The Supabase side of AuthClient. Takes the client so the tests can hand it a stub. */
export function createSupabaseAuth(sb: Pick<SupabaseClient, "auth" | "functions">): AuthClient {
  return {
    async getSession() {
      const { data, error } = await sb.auth.getSession();
      return error ? null : toSession(data.session);
    },
    onChange(listener) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => listener(toSession(session)));
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      try {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (!error && data.session) return "ok";
        // 400 is Supabase's answer to a wrong e-mail or password; anything else is the service's own trouble.
        return error && error.status === 400 ? "credentials" : "unavailable";
      } catch {
        return "unavailable";
      }
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async checkInvite(key) {
      try {
        const { data, error } = await sb.functions.invoke(INVITE_FUNCTION, { body: { action: "check", key } });
        return readResult(data, error, INVITE_CHECKS);
      } catch {
        return "unavailable";
      }
    },
    async redeemInvite(key, email, password) {
      try {
        const { data, error } = await sb.functions.invoke(INVITE_FUNCTION, {
          body: { action: "redeem", key, email, password },
        });
        return readResult(data, error, INVITE_REDEEMS);
      } catch {
        return "unavailable";
      }
    },
  };
}

/** What a build with a Supabase project has: the sign-in, and the snapshots that a signed-in user may read. */
export interface Backend {
  auth: AuthClient;
  snapshots: SnapshotSource;
}

/**
 * The app's sign-in client and snapshot source from the build's environment, or null when the site was built without one (then the
 * screens say that sign-in is not set up, or run as a demo with the recorded snapshot; see AuthProvider). Supabase's
 * library is loaded only when there is something to connect to; settings it refuses (an address that is none) count
 * as no sign-in, so the site says so instead of not starting.
 */
export async function backendFromEnv(env: {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}): Promise<Backend | null> {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  try {
    const { createClient } = await import("@supabase/supabase-js");
    // One client for both: the snapshot's request carries the session of the sign-in.
    const sb = createClient(url, key);
    return { auth: createSupabaseAuth(sb), snapshots: databaseSource(sb) };
  } catch {
    return null;
  }
}
