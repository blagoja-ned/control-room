import { useParams } from "react-router";

export function RunDetail() {
  const { runId } = useParams();
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">Run {runId}</h1>
      <p>The details of this run will be shown here.</p>
    </section>
  );
}
