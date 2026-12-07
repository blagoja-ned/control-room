// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import * as client from "../../../src/auth/client";
import { BODY_MAX, handle, keyHash, readBody, type CreateUser, type InviteStore } from "./logic";

const SITE = "https://control-room.example.test";
const KEY = "Ab9_-".repeat(7).slice(0, 32);
const PASSWORD = "a long enough password";

/** An in-memory store with one key, as the database would hold it (by hash), and spies on every call. */
async function memoryStore(options: { expired?: boolean; create?: CreateUser } = {}) {
  const hash = await keyHash(KEY);
  const row = { id: "k1", hash, used: false, usedBy: null as string | null, expired: options.expired ?? false };
  const store: InviteStore = {
    isUsable: vi.fn(async (h) => h === row.hash && !row.used && !row.expired),
    claim: vi.fn(async (h) => {
      if (h !== row.hash || row.used || row.expired) return null;
      row.used = true;
      return row.id;
    }),
    release: vi.fn(async () => {
      if (row.usedBy === null) row.used = false;
    }),
    finish: vi.fn(async (_id, userId) => {
      row.usedBy = userId;
    }),
    createUser: vi.fn(async () => options.create ?? { userId: "u1" }),
  };
  return { store, row };
}

function post(body: unknown, origin: string | null = SITE): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (origin !== null) headers.Origin = origin;
  return new Request(`${SITE}/functions/v1/invite`, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function result(response: Response): Promise<string> {
  return ((await response.json()) as { result: string }).result;
}

const redeem = (over: Record<string, unknown> = {}) => ({
  action: "redeem",
  key: KEY,
  email: "new@example.test",
  password: PASSWORD,
  ...over,
});

describe("the invite function", () => {
  it("uses the same forms as the site", () => {
    // the site checks before it asks; the function checks again. The two must agree.
    expect(client.INVITE_KEY_FORM.source).toBe(/^[A-Za-z0-9_-]{32}$/.source);
    expect(client.PASSWORD_MIN).toBe(12);
    expect(client.PASSWORD_MAX_BYTES).toBe(72);
    expect(client.EMAIL_MAX).toBe(254);
  });

  it("hashes a key as SHA-256 hex, as the database does", async () => {
    expect(await keyHash("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it.each([null, "https://evil.example", "https://control-room.example.test.evil.example"])(
    "refuses a call from another origin: %s",
    async (origin) => {
      const { store } = await memoryStore();
      const response = await handle(post({ action: "check", key: KEY }, origin), store, SITE);
      expect(response.status).toBe(403);
      expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
      expect(store.isUsable).not.toHaveBeenCalled();
    },
  );

  it("refuses everyone when the site's origin is not set", async () => {
    const { store } = await memoryStore();
    expect((await handle(post({ action: "check", key: KEY }, ""), store, "")).status).toBe(403);
  });

  it("answers the browser's preflight for the site only, and only POST", async () => {
    const { store } = await memoryStore();
    const pre = await handle(new Request(SITE, { method: "OPTIONS", headers: { Origin: SITE } }), store, SITE);
    expect(pre.status).toBe(204);
    expect(pre.headers.get("Access-Control-Allow-Origin")).toBe(SITE);
    const get = await handle(new Request(SITE, { method: "GET", headers: { Origin: SITE } }), store, SITE);
    expect(get.status).toBe(405);
  });

  it("says whether a key is usable, without spending it", async () => {
    const { store, row } = await memoryStore();
    expect(await result(await handle(post({ action: "check", key: KEY }), store, SITE))).toBe("valid");
    expect(row.used).toBe(false);
    const other = "Zz0" + KEY.slice(3);
    expect(await result(await handle(post({ action: "check", key: other }), store, SITE))).toBe("invalid");
  });

  it("says an expired key is not usable, and does not spend it", async () => {
    const { store } = await memoryStore({ expired: true });
    expect(await result(await handle(post({ action: "check", key: KEY }), store, SITE))).toBe("invalid");
    expect(await result(await handle(post(redeem()), store, SITE))).toBe("invalid");
    expect(store.createUser).not.toHaveBeenCalled();
  });

  it("makes one account with a key, and a second use of the key is refused", async () => {
    const { store, row } = await memoryStore();
    expect(await result(await handle(post(redeem()), store, SITE))).toBe("created");
    expect(store.createUser).toHaveBeenCalledWith("new@example.test", PASSWORD);
    expect(row).toMatchObject({ used: true, usedBy: "u1" });
    expect(await result(await handle(post(redeem({ email: "second@example.test" })), store, SITE))).toBe("invalid");
    expect(await result(await handle(post({ action: "check", key: KEY }), store, SITE))).toBe("invalid");
    expect(store.createUser).toHaveBeenCalledOnce();
  });

  it.each([
    [{ problem: "taken" }, 200, "taken"],
    [{ problem: "weak" }, 200, "weak"],
    [{ problem: "other" }, 503, "unavailable"],
  ] as const)("gives the key back when the account cannot be made: %j", async (create, status, want) => {
    const { store, row } = await memoryStore({ create });
    const response = await handle(post(redeem()), store, SITE);
    expect(response.status).toBe(status);
    expect(await result(response)).toBe(want);
    expect(store.release).toHaveBeenCalledWith("k1");
    expect(row.used).toBe(false);
  });

  it("refuses a password out of bounds before it touches the key", async () => {
    const { store, row } = await memoryStore();
    for (const password of ["short", "é".repeat(37)]) {
      expect(await result(await handle(post(redeem({ password })), store, SITE))).toBe("weak");
    }
    expect(store.claim).not.toHaveBeenCalled();
    expect(row.used).toBe(false);
  });

  it.each([
    ["not JSON", "{"],
    ["an array", [KEY]],
    ["no action", { key: KEY }],
    ["an unknown action", { action: "make", key: KEY }],
    ["a key out of form", { action: "check", key: KEY.slice(1) }],
    ["an extra field on check", { action: "check", key: KEY, admin: true }],
    ["an extra field on redeem", redeem({ role: "service_role" })],
    ["a missing password", { action: "redeem", key: KEY, email: "new@example.test" }],
    ["a bad e-mail", redeem({ email: "nobody" })],
    ["a long e-mail", redeem({ email: "a".repeat(250) + "@example.test" })],
    ["a password that is not text", redeem({ password: 123456789012 })],
  ])("refuses %s as a bad request, touching nothing", async (_what, body) => {
    const { store } = await memoryStore();
    const response = await handle(post(body), store, SITE);
    expect(response.status).toBe(400);
    expect(await result(response)).toBe("bad_request");
    expect(store.isUsable).not.toHaveBeenCalled();
    expect(store.claim).not.toHaveBeenCalled();
  });

  it("refuses a body over its limit", async () => {
    const { store } = await memoryStore();
    const response = await handle(post(redeem({ password: "x".repeat(BODY_MAX) })), store, SITE);
    expect(response.status).toBe(413);
  });

  it("answers 500 without details when the database fails, and never echoes the request", async () => {
    const { store } = await memoryStore();
    store.isUsable = async () => {
      throw new Error("connection to the database refused at db.internal");
    };
    const response = await handle(post({ action: "check", key: KEY }), store, SITE);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toBe('{"result":"unavailable"}');
  });

  it("keeps the account and the spent key when only the record of its user fails", async () => {
    const { store, row } = await memoryStore();
    store.finish = async () => {
      throw new Error("x");
    };
    expect(await result(await handle(post(redeem()), store, SITE))).toBe("created");
    expect(row.used).toBe(true);
  });
});

describe("readBody", () => {
  it("returns exactly the fields of each form", () => {
    expect(readBody({ action: "check", key: KEY })).toEqual({ action: "check", key: KEY });
    expect(readBody(redeem())).toEqual(redeem());
    expect(readBody(null)).toBeNull();
  });
});
