import { useParams } from "react-router";

export function PartDetail() {
  const { partId } = useParams();
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">Part {partId}</h1>
      <p>The details of this part of the system will be shown here.</p>
    </section>
  );
}
