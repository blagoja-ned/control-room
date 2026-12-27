import { memo, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { dayText } from "../data/core";
import { formatDuration } from "../data/format";
import { dayMarks, skylineOf } from "../data/skyline";
import type { Run } from "../data/snapshot";

/** A day with less of the width than this has no room for its name on a phone (styles: `data-tight`). */
const TIGHT = 0.15;

/**
 * All recorded runs as a skyline across the window. For the eye, like the Overview's core: hidden from screen readers
 * and without a Tab stop, because the page says the same in text. `lit` dims the runs a filter leaves out; `current`
 * marks the one run a page is about. Memoized: two hundred bars are not drawn again when only the list below grows.
 */
export const Skyline = memo(function Skyline({
  runs,
  lit,
  current,
}: {
  runs: Run[];
  lit?: ReadonlySet<string>;
  current?: string;
}) {
  const bars = useMemo(() => skylineOf(runs), [runs]);
  const [hovered, setHovered] = useState<Run | null>(null);
  const run = hovered ?? runs.find((r) => r.run_id === current);
  return (
    <figure className="skyline" aria-hidden="true">
      <div className="skyline-bars" onMouseLeave={() => setHovered(null)}>
        {bars.map(({ run: r, height }, i) => (
          <Link
            key={r.run_id}
            to={`/runs/${r.run_id}`}
            tabIndex={-1}
            viewTransition
            onMouseEnter={() => setHovered(r)}
            data-result={r.result}
            data-lit={(lit === undefined || lit.has(r.run_id)) && (current === undefined || r.run_id === current)}
            data-current={r.run_id === current}
            style={{ "--height": height, "--order": i / bars.length } as CSSProperties}
          />
        ))}
      </div>
      <div className="skyline-days">
        {dayMarks(bars).map((d) => (
          <span key={d.day} data-tight={d.room < TIGHT} style={{ left: `${d.at * 100}%` }}>
            {d.text}
          </span>
        ))}
      </div>
      <figcaption>
        {run ? (
          <>
            <strong>{run.step_id ?? "No step"}</strong> {run.kind}, {formatDuration(run.duration_s)},{" "}
            {dayText(run.start)} at {run.start.slice(11, 16)}
          </>
        ) : (
          "Each bar is one run, from the oldest to the newest: the longer the run, the higher the bar."
        )}
      </figcaption>
    </figure>
  );
});
