import { describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { OTHER_TOPIC, planNames, runWork, STEP_NAMES, stepHeading, stepName, topicOf } from "./names";
import type { PlanStep } from "./snapshot";
import { PARTS } from "./words";

const plan = recorded.plan as PlanStep[];

describe("the names of steps and topics", () => {
  it("names every step the recorded runs worked on, each in its own words", () => {
    const worked = new Set(recorded.runs.flatMap((r) => (r.step_id === null ? [] : [r.step_id])));
    for (const id of worked) expect(stepName(id), id).not.toBeNull();
    const names = Object.values(STEP_NAMES);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).toMatch(/^[A-Z][A-Za-z0-9 ,.:;’()&+-]{3,79}$/);
  });

  it("names every step of this website's own topic", () => {
    for (const s of plan.filter((x) => x.step_id.startsWith("NC1"))) expect(stepName(s.step_id), s.step_id).not.toBeNull();
  });

  it("finds a topic for every step of the recorded plan, by the longest beginning that fits", () => {
    for (const s of plan) expect(topicOf(s.step_id), s.step_id).not.toBe(OTHER_TOPIC);
    expect(topicOf("NP3.6d").name).toBe("Safety");
    expect(topicOf("NO.2").name).toBe("Steps only the owner can take");
    expect(topicOf("ZZ1")).toBe(OTHER_TOPIC);
  });

  it("falls back to the topic for a step without a name, and says when there was no step", () => {
    expect(runWork({ step_id: "NC1zz" })).toBe("This website");
    expect(runWork({ step_id: null })).toBe("No step recorded");
    expect(stepHeading("NC1zz")).toBe("A step of: This website");
    expect(stepName("constructor")).toBeNull();
  });

  it("gives each step of the plan a name of its own", () => {
    const names = planNames(plan);
    expect(names.size).toBe(plan.length);
    expect(new Set(names.values()).size).toBe(plan.length);
    expect(planNames([{ ...plan[0], step_id: "NC1zz", title: "A cleared title" }]).get("NC1zz")).toBe("A cleared title");
  });

  it("names each part as the snapshot does", () => {
    for (const p of recorded.parts) expect(PARTS[p.id]?.name).toBe(p.name);
  });
});
