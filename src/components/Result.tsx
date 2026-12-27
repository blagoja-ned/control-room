import type { Run } from "../data/snapshot";

/** A run's result in words, with a mark in its colour (styles: `.result`). A run that has not ended has none yet. */
export function Result({ run }: { run: Pick<Run, "end" | "result"> }) {
  const text = run.end === null ? "running" : run.result;
  return (
    <span className="result" data-result={text}>
      {text}
    </span>
  );
}
