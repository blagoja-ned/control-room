import type { Run, RunResult } from "../data/snapshot";
import { RESULT_LABELS, resultText } from "../data/words";

/** A run's result in words, with a mark in its colour (styles: `.result`). A run that has not ended has none yet. */
export function Result({ run }: { run: Pick<Run, "end" | "result"> }) {
  return (
    <span className="result" data-result={run.end === null ? "running" : run.result}>
      {resultText(run)}
    </span>
  );
}

/** What the colours of the bars and marks mean; only the results these runs have. */
export function ResultKey({ runs }: { runs: readonly Run[] }) {
  const all = Object.keys(RESULT_LABELS) as RunResult[];
  const used = all.filter((r) => runs.some((run) => run.result === r));
  return (
    <span className="result-key">
      {used.map((r) => (
        <span key={r} data-result={r}>
          {RESULT_LABELS[r]}
        </span>
      ))}
    </span>
  );
}
