import type { SupabaseClient } from "@supabase/supabase-js";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { server } from "../test/server";
import { backendFromEnv, createSupabaseAuth, INVITE_FUNCTION } from "./client";

// A stub of the two parts of the Supabase client the adapter uses; each test sets the answers it needs.
function stub(over: { invoke?: unknown; signIn?: unknown; getSession?: unknown } = {}) {
  const unsubscribe = vi.fn();
  let listener: ((event: string, session: unknown) => void) | null = null;
  const sb = {
    auth: {
      getSession: vi.fn(over.getSession as never ?? (async () => ({ data: { session: null }, error: null }))),
      onAuthStateChange: vi.fn((l: typeof listener) => {
        listener = l;
        return { data: { subscription: { unsubscribe } } };
      }),
      signInWithPassword: vi.fn(over.signIn as never ?? (async () => ({ data: { session: {} }, error: null }))),
      signOut: vi.fn(async () => ({ error: null })),
    },
    functions: { invoke: vi.fn(over.invoke as never ?? (async () => ({ data: null, error: null }))) },
  };
  return { sb, unsubscribe, fire: (s: unknown) => listener?.("SIGNED_IN", s) };
}

function adapter(s: ReturnType<typeof stub>) {
  return createSupabaseAuth(s.sb as unknown as Pick<SupabaseClient, "auth" | "functions">);
}

describe("createSupabaseAuth", () => {
  it("passes the user's id only, and follows changes until stopped", async () => {
    const s = stub({ getSession: async () => ({ data: { session: { user: { id: "u1" }, access_token: "t" } }, error: null }) });
    const auth = adapter(s);
    expect(await auth.getSession()).toEqual({ userId: "u1" });
    const seen: unknown[] = [];
    const stop = auth.onChange((x) => seen.push(x));
    s.fire({ user: { id: "u2" } });
    s.fire(null);
    expect(seen).toEqual([{ userId: "u2" }, null]);
    stop();
    expect(s.unsubscribe).toHaveBeenCalledOnce();
  });

  it.each([
    [{ data: { session: {} }, error: null }, "ok"],
    [{ data: { session: null }, error: { status: 400 } }, "credentials"],
    [{ data: { session: null }, error: { status: 500 } }, "unavailable"],
    [{ data: { session: null }, error: null }, "unavailable"],
  ])("maps a sign-in answer %j to %s", async (answer, want) => {
    const auth = adapter(stub({ signIn: async () => answer }));
    expect(await auth.signIn("a@example.test", "pw")).toBe(want);
  });

  it("calls the invite function with the action and the key", async () => {
    const s = stub({ invoke: async () => ({ data: { result: "valid" }, error: null }) });
    const auth = adapter(s);
    expect(await auth.checkInvite("k")).toBe("valid");
    expect(s.sb.functions.invoke).toHaveBeenCalledWith(INVITE_FUNCTION, { body: { action: "check", key: "k" } });
    await auth.redeemInvite("k", "a@example.test", "pw");
    expect(s.sb.functions.invoke).toHaveBeenLastCalledWith(INVITE_FUNCTION, {
      body: { action: "redeem", key: "k", email: "a@example.test", password: "pw" },
    });
  });

  it.each([
    [{ data: { result: "created" }, error: null }, "created"],
    [{ data: { result: "taken" }, error: null }, "taken"],
    [{ data: { result: "valid" }, error: null }, "unavailable"],
    [{ data: { result: "created" }, error: new Error("x") }, "unavailable"],
    [{ data: "created", error: null }, "unavailable"],
    [{ data: null, error: null }, "unavailable"],
  ])("reads only the known answers of redeem: %j", async (answer, want) => {
    const auth = adapter(stub({ invoke: async () => answer }));
    expect(await auth.redeemInvite("k", "a@example.test", "pw")).toBe(want);
  });

  it("turns a thrown error into unavailable", async () => {
    const boom = async () => {
      throw new Error("network");
    };
    const auth = adapter(stub({ invoke: boom, signIn: boom }));
    expect(await auth.checkInvite("k")).toBe("unavailable");
    expect(await auth.redeemInvite("k", "a@example.test", "pw")).toBe("unavailable");
    expect(await auth.signIn("a@example.test", "pw")).toBe("unavailable");
  });
});

describe("backendFromEnv", () => {
  it("is null without both values", async () => {
    expect(await backendFromEnv({})).toBeNull();
    expect(await backendFromEnv({ VITE_SUPABASE_URL: "https://x.invalid", VITE_SUPABASE_ANON_KEY: " " })).toBeNull();
    expect(await backendFromEnv({ VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "k" })).toBeNull();
  });

  it("is null, not an error, for an address that is none", async () => {
    expect(await backendFromEnv({ VITE_SUPABASE_URL: "not an address", VITE_SUPABASE_ANON_KEY: "k" })).toBeNull();
  });

  it("is a client with both values", async () => {
    const backend = await backendFromEnv({ VITE_SUPABASE_URL: "https://x.invalid", VITE_SUPABASE_ANON_KEY: "k" });
    expect(backend).not.toBeNull();
    expect(await backend!.auth.getSession()).toBeNull();
    server.use(http.get("https://x.invalid/rest/v1/snapshots", () => HttpResponse.json([{ body: "the row" }])));
    expect(await backend!.snapshots()).toBe("the row");
  });
});
