// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import recorded from "../../../src/mocks/snapshot.json";
import { AHEAD_MAX_MS, BODY_MAX, handle, type SnapshotStore } from "./logic";

const SECRET = "Ab9_-".repeat(9).slice(0, 43);
const NOW = Date.parse(recorded.as_of) + 60_000;

function memoryStore() {
  const rows: unknown[] = [];
  const times = new Set<string>();
  const store: SnapshotStore = {
    insert: vi.fn(async (s) => {
      if (times.has(s.as_of)) return "already" as const;
      times.add(s.as_of);
      rows.push(s);
      return "stored" as const;
    }),
  };
  return { store, rows };
}

function post(body: BodyInit, headers: Record<string, string> = { "x-api-key": SECRET }): Request {
  return new Request("https://project.example.test/functions/v1/snapshot", { method: "POST", headers, body });
}

const fresh = () => structuredClone(recorded) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function send(body: unknown, store: SnapshotStore, now = NOW) {
  const response = await handle(post(typeof body === "string" ? body : JSON.stringify(body)), store, SECRET, now);
  return { status: response.status, body: (await response.json()) as Record<string, string> };
}

describe("the snapshot function", () => {
  it("checks with the same file as the site", () => {
    const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");
    expect(read("./form.ts")).toBe(read("../../../src/data/snapshot.ts"));
  });

  it("stores one row for a snapshot in its form", async () => {
    const { store, rows } = memoryStore();
    expect(await send(recorded, store)).toEqual({ status: 201, body: { result: "stored" } });
    expect(rows).toEqual([recorded]);
  });

  it("answers a second sending of the same snapshot without a second row", async () => {
    const { store, rows } = memoryStore();
    await send(recorded, store);
    expect(await send(recorded, store)).toEqual({ status: 200, body: { result: "already" } });
    expect(rows).toHaveLength(1);
  });

  it.each([
    ["no secret", {}],
    ["an empty one", { "x-api-key": "" }],
    ["a wrong one of the same length", { "x-api-key": "B" + SECRET.slice(1) }],
    ["only its beginning", { "x-api-key": SECRET.slice(0, -1) }],
    ["more than it", { "x-api-key": SECRET + "x" }],
    ["another case", { "x-api-key": SECRET.toLowerCase() }],
    ["the secret in another header", { Authorization: `Bearer ${SECRET}`, apikey: SECRET }],
    ["the header twice", new Headers([["x-api-key", SECRET], ["x-api-key", SECRET]])],
  ])("refuses %s, and reads nothing of the body", async (_what, headers) => {
    const { store } = memoryStore();
    const request = new Request("https://x.example.test", { method: "POST", headers, body: JSON.stringify(recorded) });
    const response = await handle(request, store, SECRET, NOW);
    expect(response.status).toBe(401);
    expect(await response.text()).toBe('{"result":"refused"}');
    expect(request.bodyUsed).toBe(false);
    expect(store.insert).not.toHaveBeenCalled();
  });

  it("compares the whole secret: one whose hash begins the same is refused", async () => {
    const first = (text: string) => createHash("sha256").update(text).digest()[0];
    let near = 0;
    while (first(`${SECRET}${near}`) !== first(SECRET)) near++;
    const { store } = memoryStore();
    const request = post(JSON.stringify(recorded), { "x-api-key": `${SECRET}${near}` });
    expect((await handle(request, store, SECRET, NOW)).status).toBe(401);
  });

  it.each(["", "x".repeat(39), `${"x".repeat(40)} $b = New-Object byte[] 32`])("refuses everyone while its own secret is not in its form: %j", async (own) => {
    const { store } = memoryStore();
    const request = post(JSON.stringify(recorded), { "x-api-key": own });
    const response = await handle(request, store, own, NOW);
    expect(response.status).toBe(503);
    expect(store.insert).not.toHaveBeenCalled();
  });

  it.each(["GET", "HEAD", "PUT", "PATCH", "DELETE", "OPTIONS"])("refuses the method %s", async (method) => {
    const { store } = memoryStore();
    const request = new Request("https://x.example.test", { method, headers: { "x-api-key": SECRET, Origin: "https://a.example" } });
    const response = await handle(request, store, SECRET, NOW);
    expect(response.status).toBe(405);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(store.insert).not.toHaveBeenCalled();
  });

  it.each<[string, (s: Record<string, any>) => unknown]>([ // eslint-disable-line @typescript-eslint/no-explicit-any
    ["an unknown field at the top", (s) => ({ ...s, note: "x" })],
    ["an unknown field in a run", (s) => (s.runs[0].text = "x", s)],
    ["an unknown field in a part", (s) => (s.parts[0].address = "x", s)],
    ["an unknown field in the usage", (s) => (s.usage = { ...s.usage, paid: 1 }, s)],
    ["a field in another case", (s) => (delete s.schema, { ...s, Schema: 1 })],
    ["a missing field", (s) => (delete s.plan, s)],
    ["another schema", (s) => ({ ...s, schema: 2 })],
    ["a kind that is not on the list", (s) => (s.runs[0].kind = "payment", s)],
    ["a title with an address", (s) => (s.plan[0].title = "see https://a.example", s)],
    ["a day that does not exist", (s) => ({ ...s, as_of: "2026-02-30T00:00:00Z" })],
    ["an hour that does not exist", (s) => ({ ...s, as_of: "2026-12-26T24:00:00Z" })],
    ["a time in another form", (s) => ({ ...s, as_of: "yesterday" })],
    ["a list in place of the snapshot", (s) => [s]],
    ["two snapshots", (s) => ({ snapshots: [s, s] })],
    ["null", () => null],
  ])("refuses %s, and stores nothing", async (_what, change) => {
    const { store } = memoryStore();
    const got = await send(change(fresh()), store);
    expect(got.status).toBe(400);
    expect(got.body.result).toBe("bad_form");
    expect(store.insert).not.toHaveBeenCalled();
  });

  it("refuses a __proto__ field, which JSON can carry", async () => {
    const { store } = memoryStore();
    const got = await send(JSON.stringify(recorded).replace("{", '{"__proto__":{"admin":true},'), store);
    expect(got.body.result).toBe("bad_form");
  });

  it("names the place of a fault, never its value", async () => {
    const { store } = memoryStore();
    const s = fresh();
    s.runs[1].kind = "a-private-word";
    expect((await send(s, store)).body).toEqual({ result: "bad_form", where: "runs[1].kind" });
  });

  it("refuses a time ahead of the clock, which would stay the newest", async () => {
    const at = Date.parse(recorded.as_of);
    const { store } = memoryStore();
    expect((await send(recorded, store, at - AHEAD_MAX_MS - 1)).body.where).toBe("as_of: ahead");
    expect(store.insert).not.toHaveBeenCalled();
    expect((await send(recorded, store, at - AHEAD_MAX_MS)).status).toBe(201);
  });

  it.each(["", "{", "as_of=1", "\ufeff\ufeff{}"])("refuses text that is not JSON: %j", async (text) => {
    const { store } = memoryStore();
    expect((await send(text, store)).body.result).toBe("not_json");
  });

  it("refuses bytes that are not UTF-8", async () => {
    const { store } = memoryStore();
    const response = await handle(post(new Uint8Array([0x22, 0xff, 0x22])), store, SECRET, NOW);
    expect(await response.json()).toEqual({ result: "not_json" });
  });

  it("refuses a body over its limit by its bytes, and takes one at the limit", async () => {
    const { store } = memoryStore();
    const text = JSON.stringify(recorded);
    const size = new TextEncoder().encode(text).length;
    expect((await send(text + " ".repeat(BODY_MAX - size), store)).status).toBe(201);
    expect((await send(text + " ".repeat(BODY_MAX - size + 1), store)).status).toBe(413);
    expect((await send(`"${"é".repeat(BODY_MAX / 2)}"`, store)).status).toBe(413);
    expect(store.insert).toHaveBeenCalledOnce();
  });

  it("refuses a declared length over the limit without reading", async () => {
    const { store } = memoryStore();
    const request = post("{}", { "x-api-key": SECRET, "Content-Length": String(BODY_MAX + 1) });
    expect((await handle(request, store, SECRET, NOW)).status).toBe(413);
    expect(request.bodyUsed).toBe(false);
  });

  it("stops reading a stream without a length once it passes the limit", async () => {
    const { store } = memoryStore();
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 65_536;
        controller.enqueue(new Uint8Array(65_536).fill(0x20));
      },
    });
    const init = { method: "POST", headers: { "x-api-key": SECRET }, body: endless, duplex: "half" };
    const response = await handle(new Request("https://x.example.test", init as RequestInit), store, SECRET, NOW);
    expect(response.status).toBe(413);
    expect(sent).toBeLessThan(2 * BODY_MAX);
  });

  it("answers 500 without details when the database fails", async () => {
    const store: SnapshotStore = {
      insert: async () => {
        throw new Error("refused at db.internal");
      },
    };
    expect(await send(recorded, store)).toEqual({ status: 500, body: { result: "unavailable" } });
  });
});
