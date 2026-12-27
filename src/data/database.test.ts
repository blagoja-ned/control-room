import { createClient } from "@supabase/supabase-js";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { server } from "../test/server";
import { fetchSnapshot, HttpError, NoSnapshotError, setSnapshotSource } from "./api";
import { databaseSource } from "./database";
import { SnapshotError } from "./snapshot";

// The real Supabase client against a stubbed network, so the request it makes is the one that is tested.

const PROJECT = "https://project.invalid";
const TABLE = `${PROJECT}/rest/v1/snapshots`;

function connect() {
  setSnapshotSource("live", databaseSource(createClient(PROJECT, "public-key", { auth: { persistSession: false } })));
}
afterEach(() => setSnapshotSource("live", null));

describe("databaseSource", () => {
  it("asks for the newest row's body only, and gives the checked snapshot", async () => {
    let asked: URLSearchParams | undefined;
    server.use(
      http.get(TABLE, ({ request }) => {
        asked = new URL(request.url).searchParams;
        return HttpResponse.json([{ body: recorded }]);
      }),
    );
    connect();
    expect((await fetchSnapshot("live", new AbortController().signal)).as_of).toBe(recorded.as_of);
    expect(Object.fromEntries(asked!)).toEqual({ select: "body", order: "as_of.desc", limit: "1" });
  });

  it("says that no snapshot has arrived when the table gives no row", async () => {
    server.use(http.get(TABLE, () => HttpResponse.json([])));
    connect();
    await expect(fetchSnapshot("live")).rejects.toBeInstanceOf(NoSnapshotError);
  });

  it("refuses a row whose body is not a snapshot", async () => {
    server.use(http.get(TABLE, () => HttpResponse.json([{ body: { schema: 1 } }])));
    connect();
    await expect(fetchSnapshot("live")).rejects.toBeInstanceOf(SnapshotError);
  });

  it("passes on the status of a refusal, not its text", async () => {
    server.use(http.get(TABLE, () => HttpResponse.json({ message: "permission denied", code: "42501" }, { status: 401 })));
    connect();
    const error = await fetchSnapshot("live").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(401);
    expect((error as HttpError).message).not.toContain("permission");
  });

  it("stops when the request is given up", async () => {
    server.use(http.get(TABLE, () => HttpResponse.json([{ body: recorded }])));
    connect();
    const gone = new AbortController();
    gone.abort();
    await expect(fetchSnapshot("live", gone.signal)).rejects.toThrow("could not be reached");
  });
});
