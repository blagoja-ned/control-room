import type { CSSProperties } from "react";
import type { PlanStep } from "../data/snapshot";

/** The whole plan as tiles, one for each step in the plan's order. For the eye: the page says the same in text. */
export function PlanMosaic({ plan, lit }: { plan: PlanStep[]; lit?: (step: PlanStep) => boolean }) {
  const done = plan.filter((s) => s.status === "done").length;
  return (
    <figure className="mosaic" aria-hidden="true">
      <p className="mosaic-figure">
        <strong>{done}</strong>
        <span>of {plan.length} steps are done</span>
      </p>
      <div className="mosaic-tiles">
        {plan.map((s, i) => (
          <span
            key={s.step_id}
            data-status={s.status}
            data-lit={lit === undefined || lit(s)}
            style={{ "--order": i / plan.length } as CSSProperties}
          />
        ))}
      </div>
    </figure>
  );
}
