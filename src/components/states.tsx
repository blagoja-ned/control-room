import type { ReactNode } from "react";
import { useIsDemo } from "../auth/session";
import { HttpError, NoSnapshotError } from "../data/api";
import { formatTime } from "../data/format";
import { SnapshotError, type Snapshot } from "../data/snapshot";
import { isOld, useSnapshot } from "../data/useSnapshot";

// The four states every screen shares: loading, empty, error and stale data.

export function Loading({ what = "the latest snapshot" }: { what?: string }) {
  return (
    <p role="status" className="state state-loading">
      Loading {what}…
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="state state-empty">{children}</p>;
}

/** Plain words for what went wrong; the error's own text is not shown (it may hold more than the page should). */
export function describeError(error: unknown): string {
  if (error instanceof SnapshotError) return `The data did not arrive in its expected form (at ${error.where}).`;
  if (error instanceof HttpError) return `The server answered with status ${error.status}.`;
  return "The server could not be reached.";
}

function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="state state-error">
      <p>
        <strong>The data could not be loaded.</strong> {describeError(error)}
      </p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

function StaleNotice({ asOf, refreshFailed }: { asOf: string; refreshFailed: boolean }) {
  return (
    <p role="status" className="state state-stale">
      {refreshFailed ? "The latest refresh failed. " : ""}
      This data is from {formatTime(asOf)} and may be out of date.
    </p>
  );
}

/**
 * Loads the snapshot and shows its state: loading, none yet, an error with a retry, or the page (with a stale-data notice
 * when the snapshot is old or the latest refresh failed, else a line with its time). A demo shows a recorded
 * snapshot, which is old by its nature and has its own notice, so there its age is no warning. `now` is for tests;
 * the page uses the clock.
 */
export function SnapshotGate({
  children,
  now = Date.now,
}: {
  children: (snapshot: Snapshot) => ReactNode;
  now?: () => number;
}) {
  const query = useSnapshot();
  const demo = useIsDemo();
  if (query.data === undefined) {
    if (query.error instanceof NoSnapshotError) {
      return <Empty>The system has not sent any data yet. This page looks again every few minutes.</Empty>;
    }
    if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
    return <Loading />;
  }
  const refreshFailed = query.isRefetchError;
  const stale = refreshFailed || (!demo && isOld(query.data.as_of, now()));
  return (
    <>
      {stale ? (
        <StaleNotice asOf={query.data.as_of} refreshFailed={refreshFailed} />
      ) : (
        <p className="as-of">Data as of {formatTime(query.data.as_of)}</p>
      )}
      {children(query.data)}
    </>
  );
}
