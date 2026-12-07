import { useParams } from "react-router";

export function StepDetail() {
  const { stepId } = useParams();
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">Step {stepId}</h1>
      <p>The details of this plan step will be shown here.</p>
    </section>
  );
}
