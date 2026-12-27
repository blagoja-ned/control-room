import type { RunResult } from "../data/snapshot";

/** A run's result in words, with a mark in its colour (styles: `.result`). */
export function Result({ result }: { result: RunResult }) {
  return (
    <span className="result" data-result={result}>
      {result}
    </span>
  );
}
