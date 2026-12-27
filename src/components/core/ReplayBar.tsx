import { useId } from "react";
import type { Replay } from "./useReplay";

/** The replay's controls: play or pause, and a slider over the runs (a native one, so the arrow keys work). */
export function ReplayBar({ replay, total, moment }: { replay: Replay; total: number; moment: string }) {
  const id = useId();
  return (
    <div className="replay">
      <button type="button" onClick={replay.toggle}>
        {replay.playing ? "Pause" : "Replay"}
      </button>
      <label htmlFor={id}>Runs up to</label>
      <input
        id={id}
        type="range"
        min={1}
        max={total}
        value={replay.count}
        onChange={(e) => replay.goTo(Number(e.target.value))}
        aria-valuetext={`run ${replay.count} of ${total}, ${moment}`}
      />
      {/* not an <output>: that is a live region, and would read out every tick of a playing replay */}
      <span className="replay-moment">{moment}</span>
    </div>
  );
}
