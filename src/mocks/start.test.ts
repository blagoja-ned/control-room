import { afterEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { fetchSnapshot, setSnapshotSource, SNAPSHOT_PATH } from "../data/api";
import { server } from "../test/server";
import recorded from "./snapshot.json";
import { startMocks } from "./start";

afterEach(() => setSnapshotSource("recorded", null));

/** The network as a static host answers it when no worker is there: the app's own page for every address. */
function onlyTheHost() {
  server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.html("<!doctype html><title>Control Room</title>")));
}

describe("starting the recorded snapshot", () => {
  it("leaves the app's own request in place when the worker starts", async () => {
    const start = vi.fn().mockResolvedValue(undefined);
    await startMocks(async () => ({ start }));
    expect(start).toHaveBeenCalledOnce();
    onlyTheHost();
    await expect(fetchSnapshot("recorded")).rejects.toThrow("not JSON"); // still the request; the host has no snapshot
  });

  it.each([
    ["the browser refuses the worker", async () => ({ start: () => Promise.reject(new Error("no service worker")) })],
    ["the worker's file does not load", () => Promise.reject(new Error("no such file"))],
    ["the worker never answers", async () => ({ start: () => new Promise(() => {}) })],
  ])("reads the snapshot from the bundle when %s", async (_why, load) => {
    onlyTheHost();
    await startMocks(load, 20);
    expect((await fetchSnapshot("recorded")).as_of).toBe(recorded.as_of);
  });
});
