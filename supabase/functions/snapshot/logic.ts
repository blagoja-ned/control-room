// The snapshot function's logic, kept free of Deno and of Supabase so the project's tests can run it (index.ts wires it
// to Supabase). The system's exporter sends one snapshot; it becomes one row of the `snapshots` table. This is the only
// way data gets into the site.
//
// The caller proves itself with a long random secret in the header x-api-key. Until that is checked nothing of the
// request's body is read. What is stored is the checked snapshot, never the text that came in.
//
// What it never does: log or return the secret or a value from the snapshot; answer a browser (no CORS headers).

// A copy of the site's own check, so that this folder can be deployed alone. A test keeps the two the same.
import { parseSnapshot, SnapshotError, type Snapshot } from "./form.ts";

export const SECRET_HEADER = "x-api-key";
/** A secret of another form in the settings (too short, or some other text pasted there) is treated as none. */
export const SECRET_FORM = /^[A-Za-z0-9_-]{40,}$/;
/** In bytes. The snapshot of 27 December 2026 has 82 thousand. */
export const BODY_MAX = 400_000;
/** How far `as_of` may lie ahead of this server's clock. A date far ahead would stay the newest row for good. */
export const AHEAD_MAX_MS = 10 * 60 * 1000;

export interface SnapshotStore {
  /** Inserts one row. "already" when a row with this `as_of` exists; that row is left as it is. */
  insert(snapshot: Snapshot): Promise<"stored" | "already">;
}

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** Compares by hash and over the whole length, so the time taken says nothing about how much was right. */
async function same(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let differ = 0;
  for (let i = 0; i < x.length; i++) differ |= x[i] ^ y[i];
  return differ === 0;
}

/** The body's bytes, or null as soon as they pass the limit (whatever Content-Length says). */
async function readLimited(request: Request, max: number): Promise<Uint8Array | null> {
  if (Number(request.headers.get("Content-Length") ?? 0) > max) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return all;
}

function answer(status: number, result: string, more: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ result, ...more }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function handle(request: Request, store: SnapshotStore, secret: string, now: number): Promise<Response> {
  if (request.method !== "POST") return answer(405, "method");
  if (!SECRET_FORM.test(secret)) return answer(503, "not_set_up");
  if (!(await same(request.headers.get(SECRET_HEADER) ?? "", secret))) return answer(401, "refused");

  try {
    const bytes = await readLimited(request, BODY_MAX);
    if (bytes === null) return answer(413, "too_large");

    let value: unknown;
    try {
      value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      return answer(400, "not_json");
    }

    let snapshot: Snapshot;
    try {
      snapshot = parseSnapshot(value);
    } catch (e) {
      if (!(e instanceof SnapshotError)) throw e;
      // The place in the snapshot only ("runs[3].kind"), never its value.
      return answer(400, "bad_form", { where: e.where });
    }
    if (Date.parse(snapshot.as_of) > now + AHEAD_MAX_MS) return answer(400, "bad_form", { where: "as_of: ahead" });

    const stored = await store.insert(snapshot);
    return answer(stored === "stored" ? 201 : 200, stored);
  } catch {
    return answer(500, "unavailable");
  }
}
