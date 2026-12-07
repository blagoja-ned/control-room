// The invite function's logic, kept free of Deno and of Supabase so the project's tests can run it (index.ts wires
// it to Supabase). It checks a one-time invite key, and spends it to make one account. Public sign-ups are off in
// the project, so this is the only way an account is made.
//
// What it never does: log or return a key, an e-mail or a password; tell more than the answers below; answer a
// page other than the site's own origin.

export const KEY_FORM = /^[A-Za-z0-9_-]{32}$/;
export const EMAIL_FORM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const EMAIL_MAX = 254;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX_BYTES = 72;
export const BODY_MAX = 4096;

export type CreateUser = { userId: string } | { problem: "taken" | "weak" | "other" };

/** The database side, given by index.ts (or by a test). Keys are only ever handled as their SHA-256 hex. */
export interface InviteStore {
  /** True when a key with this hash exists, is not used and has not expired. */
  isUsable(keyHash: string): Promise<boolean>;
  /** Marks the key used, in one statement that only matches an unused, unexpired key; its id, or null. */
  claim(keyHash: string): Promise<string | null>;
  /** Gives a claimed key back when the account could not be made. */
  release(id: string): Promise<void>;
  /** Records which account the key made. */
  finish(id: string, userId: string): Promise<void>;
  createUser(email: string, password: string): Promise<CreateUser>;
}

export async function keyHash(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Body = { action: "check"; key: string } | { action: "redeem"; key: string; email: string; password: string };

/** The request's body if it has exactly one of the two forms, else null. */
export function readBody(value: unknown): Body | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const keys = Object.keys(v).sort().join(",");
  if (typeof v.key !== "string" || !KEY_FORM.test(v.key)) return null;
  if (v.action === "check" && keys === "action,key") return { action: "check", key: v.key };
  if (v.action === "redeem" && keys === "action,email,key,password") {
    const { email, password } = v;
    if (typeof email !== "string" || email.length > EMAIL_MAX || !EMAIL_FORM.test(email)) return null;
    if (typeof password !== "string") return null;
    return { action: "redeem", key: v.key, email, password };
  }
  return null;
}

function passwordFits(password: string): boolean {
  return [...password].length >= PASSWORD_MIN && new TextEncoder().encode(password).length <= PASSWORD_MAX_BYTES;
}

const ALLOW_HEADERS = "authorization, x-client-info, apikey, content-type";

export async function handle(request: Request, store: InviteStore, siteOrigin: string): Promise<Response> {
  const origin = request.headers.get("Origin");
  // Only the site's own pages may call; a missing setting refuses everyone rather than everyone being let in.
  if (!siteOrigin || origin !== siteOrigin) return new Response(null, { status: 403 });
  const cors = {
    "Access-Control-Allow-Origin": siteOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": ALLOW_HEADERS,
    Vary: "Origin",
  };
  const answer = (status: number, result: string) =>
    new Response(JSON.stringify({ result }), {
      status,
      headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return answer(405, "method");

  try {
    const text = await request.text();
    if (text.length > BODY_MAX) return answer(413, "too_large");
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return answer(400, "bad_request");
    }
    const body = readBody(parsed);
    if (!body) return answer(400, "bad_request");

    const hash = await keyHash(body.key);
    if (body.action === "check") return answer(200, (await store.isUsable(hash)) ? "valid" : "invalid");

    // The password is checked before the key is touched, so a refused password does not spend a key.
    if (!passwordFits(body.password)) return answer(200, "weak");
    const id = await store.claim(hash);
    if (id === null) return answer(200, "invalid");
    let made: CreateUser;
    try {
      made = await store.createUser(body.email, body.password);
    } catch {
      made = { problem: "other" };
    }
    if ("problem" in made) {
      await store.release(id);
      return made.problem === "other" ? answer(503, "unavailable") : answer(200, made.problem);
    }
    try {
      await store.finish(id, made.userId);
    } catch {
      // The account exists and the key stays spent; only the record of who used it is missing.
    }
    return answer(200, "created");
  } catch {
    return answer(500, "unavailable");
  }
}
