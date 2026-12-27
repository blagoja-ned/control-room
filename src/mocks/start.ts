import { setSnapshotSource } from "../data/api";

// Starts the recorded snapshot for a development or demo build. MSW answers the app's own request through a service
// worker. A browser may refuse one (private windows, strict settings, some automated browsers): then the same
// recorded snapshot is read straight from the bundle, so the demo still opens instead of showing a blank page.

const START_LIMIT_MS = 5000;

/** The part of MSW's worker this file needs; the tests pass their own. */
export interface MockWorker {
  start(options: { onUnhandledFrame: "bypass"; quiet: boolean }): Promise<unknown>;
}

const loadWorker = async (): Promise<MockWorker> => (await import("./browser")).worker;

export async function startMocks(load: () => Promise<MockWorker> = loadWorker, limitMs = START_LIMIT_MS): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("the worker did not start in time")), limitMs);
  });
  const started = load().then((worker) => worker.start({ onUnhandledFrame: "bypass", quiet: true }));
  try {
    await Promise.race([started, tooLate]);
  } catch {
    setSnapshotSource("recorded", async () => (await import("./snapshot.json")).default);
  } finally {
    clearTimeout(timer);
  }
}
