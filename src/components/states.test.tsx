import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { HttpError, NoSnapshotError, setSnapshotSource, SNAPSHOT_PATH } from "../data/api";
import { formatTime } from "../data/format";
import { SnapshotError } from "../data/snapshot";
import { isOld, makeQueryClient, snapshotKey, STALE_AFTER_MS } from "../data/useSnapshot";
import recorded from "../mocks/snapshot.json";
import { server } from "../test/server";
import { testQueryClient } from "../test/render";
import { describeError, SnapshotGate } from "./states";

const TAKEN = Date.parse(recorded.as_of);
const HOUR = 60 * 60 * 1000;

function renderGate(now: number, client = testQueryClient()) {
  render(
    <QueryClientProvider client={client}>
      <SnapshotGate now={() => now}>{(snap) => <p>parts: {snap.parts.length}</p>}</SnapshotGate>
    </QueryClientProvider>,
  );
  return client;
}

function answer(status: number) {
  server.use(http.get(SNAPSHOT_PATH, () => new HttpResponse(null, { status })));
}

describe("SnapshotGate", () => {
  it("shows loading, then the page from the recorded snapshot", async () => {
    renderGate(TAKEN + HOUR);
    expect(screen.getByRole("status").textContent).toBe("Loading the latest snapshot…");
    expect(await screen.findByText(`parts: ${recorded.parts.length}`)).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows the server's status and a retry that loads the page", async () => {
    answer(500);
    renderGate(TAKEN + HOUR);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The data could not be loaded.");
    expect(alert.textContent).toContain("status 500");
    server.resetHandlers();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(`parts: ${recorded.parts.length}`)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says that nothing has arrived yet, not that something failed, and does not ask again at once", async () => {
    let asked = 0;
    setSnapshotSource("live", async () => {
      asked += 1;
      throw new NoSnapshotError();
    });
    try {
      renderGate(TAKEN + HOUR, makeQueryClient());
      expect(await screen.findByText(/has not sent any data yet/)).toBeTruthy();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(asked).toBe(1);
    } finally {
      setSnapshotSource("live", null);
    }
  });

  it("says when the server cannot be reached", async () => {
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.error()));
    renderGate(TAKEN + HOUR);
    expect((await screen.findByRole("alert")).textContent).toContain("could not be reached");
  });

  it("shows no page for a snapshot out of its form, and names only the place", async () => {
    const bad = JSON.parse(JSON.stringify(recorded));
    bad.parts[0].state = "secret-looking value";
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json(bad)));
    renderGate(TAKEN + HOUR);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("did not arrive in its expected form (at parts[0].state)");
    expect(alert.textContent).not.toContain("secret-looking value");
    expect(screen.queryByText(/^parts:/)).toBeNull();
  });

  it("marks a snapshot older than the limit as stale, and a fresh one not", async () => {
    renderGate(TAKEN + STALE_AFTER_MS + 1000);
    expect(await screen.findByText(`parts: ${recorded.parts.length}`)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe(
      `This data is from ${formatTime(recorded.as_of)} and may be out of date.`,
    );
  });

  it("keeps the page with a notice when a refresh fails", async () => {
    const client = renderGate(TAKEN + HOUR);
    expect(await screen.findByText(`parts: ${recorded.parts.length}`)).toBeTruthy();
    answer(503);
    await act(() => client.refetchQueries({ queryKey: snapshotKey }));
    expect((await screen.findByRole("status")).textContent).toBe(
      `The latest refresh failed. This data is from ${formatTime(recorded.as_of)} and may be out of date.`,
    );
    expect(screen.getByText(`parts: ${recorded.parts.length}`)).toBeTruthy();
  });
});

describe("the data rules", () => {
  it("counts a snapshot as old only past the limit, and an unreadable time as old", () => {
    expect(isOld(recorded.as_of, TAKEN + STALE_AFTER_MS)).toBe(false);
    expect(isOld(recorded.as_of, TAKEN + STALE_AFTER_MS + 1)).toBe(true);
    expect(isOld("not a time", TAKEN)).toBe(true);
  });

  it("retries a network error once more, never a snapshot out of its form", () => {
    const retry = makeQueryClient().getDefaultOptions().queries?.retry;
    if (typeof retry !== "function") throw new Error("retry is not a rule");
    expect(retry(0, new SnapshotError("x"))).toBe(false);
    expect(retry(0, new TypeError("fetch failed"))).toBe(true);
    expect(retry(1, new HttpError(502))).toBe(true);
    expect(retry(2, new HttpError(502))).toBe(false);
  });

  it("does not repeat an unknown error's own text", () => {
    expect(describeError(new Error("token=abc"))).toBe("The server could not be reached.");
  });
});
