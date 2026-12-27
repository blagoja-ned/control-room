// Plain names for the plan's steps and topics. The system names its steps by short codes, which say nothing to a
// visitor, and the snapshot holds only those codes. So the names stand here, in the app's code: one for each step the
// recorded runs worked on and for each step of this website, and one for each topic (a group of steps whose codes begin alike). Each is written from the
// step's own line in the system's plan. A step without a name of its own is called by its topic and its place in it.

import type { PlanStep, Run } from "./snapshot";

export const STEP_NAMES: Readonly<Record<string, string>> = {
  NC1: "Building this website",
  NC1a: "The package tool installed",
  NC1b: "Installing packages only after checks",
  NC1b1: "The checks before a package is installed",
  NC1b2: "The checked install itself",
  NC1c: "A closed box for builds and tests, without a network",
  NC1d: "The first skeleton of this website",
  NC1e: "The recorded data this website shows",
  NC1e1: "The builder that picks the data this website may show",
  NC1e2: "The first recorded data in this website",
  NC1e3: "Corrections to the recorded data",
  NC1f: "The upload tool for this website’s code",
  NC1g: "The script the owner publishes with",
  NC1h: "The page frame and the Overview",
  NC1i: "The Runs list and the page of one run",
  NC1j: "The Plan page and the page of one step",
  NC1k: "Sign-in and registration by invitation",
  NC1k2: "The sign-in files allowed into the closed box",
  NC1l: "Reading the terms of the hosting services",
  NC1m: "Sending fresh data to the website by itself",
  NC1n: "Preparing for the first showing",
  NC1n1: "What could be prepared before the site was online",
  NC1n2: "The site online and compared with the code",
  NC1p1: "The map, part one: drawing the parts",
  NC1p2: "The map, part two: placing the parts automatically",
  NC1p3: "The map, part three: parts keep their place",
  NC1p4: "The map, part four: using it with the keyboard",
  NC1p5: "The map, part five: following a job",
  NC1s: "A guide to this website’s code for the owner",
  NC1q: "Room for a change asked for at the first showing",
  NC1r1: "The final version: what needed no site",
  NC1r2: "The final version: the site compared once more",
  NC1r3: "The page about what is being built",
  NC1w: "The first redesign of this website",
  NC1x: "A closed browser to look at the pages while building",
  NC1y: "Looking at public web pages in the closed browser",
  NC1z: "A Back button on the detail pages",
  NC1w4a: "Design guides checked before use",
  NC1w4b: "Polishing this website with the design guides",
  NC1w5: "This website in plain words",
  NC1w6: "A tick box on the page of runs",
  NC1r: "The final version of this website",
  NC1t: "How the owner’s own changes join this website’s code",
  NC1u: "A tool that takes in the owner’s own changes",
  NC1v: "The publish list shows every file a merge changes",
  NC1f2: "First upload of this website’s code",
  NC1f3: "Three harmless values allowed by the upload check",
  NC1w2: "A moving background and new pictures for this website",
  NC1w3: "A new look for the map",
  NC2: "A nicer approval console for the owner",
  NC2r: "Explanations for the references in a request to the owner",
  NC2x: "A priority order for the owner’s open requests",
  NC2yb2: "A stronger test that a trial run of the daily summary sends nothing",
  NC2y2: "A Focus now tab in the owner’s console",
  NC2y3: "The next release of the owner’s console",
  NC2y3b: "Building the new console release",
  NC2y3c: "Security review of the new console release",
  NC2y3d: "Handing the new console release to the owner",
  NC2y3e: "Deciding whether a started group of requests stays in focus",
  NC2y3f: "A started group of requests stays in focus until it is finished",
  NC3a: "A shorter wait before an update of the AI tool",
  NC3b: "The AI tool updated to a newer version",
  NC3c: "New steps for updating the AI tool",
  NC4a: "Checks that cost less to start",
  NC4b: "Shorter standing instructions for every run",
  NC4c: "Deciding how much effort each kind of work gets",
  NC4c2: "The new effort levels put to use",
  NC4d: "Work budgets set again, and a question to the owner about the total",
  NC4e: "A smaller plan file",
  "NE2.2c": "First update of the survey of AI tools",
  "NH1.5d": "Reviews no longer counted against the work budgets",
  "NH2.4b": "Updates of the AI tool without the owner, with every check kept",
  "NM1.34": "Repairing the recipe for a protected copy of a safety check",
  "NM1.35": "A step that waits for an answer is no longer counted as done",
  "NM1.36": "New budgets for three areas of work",
  "NM1.4r18": "Eighteenth review of the recent work",
  "NM1.4r19": "Nineteenth review of the recent work",
  "NM1.4r20": "Twentieth review of the recent work",
  "NM1.4r21": "Twenty-first review of the recent work",
  "NM1.4r22": "Twenty-second review of the recent work",
  "NM1.4r23": "Twenty-third review of the recent work",
  "NM1.4r24": "Twenty-fourth review of the recent work, put off",
  "NP3.6f4e9c": "A corrected safety settings file, built and tested",
  "NP3.6f4e9d": "Written checks for the corrected settings file",
};

export interface Topic {
  /** How the codes of its steps begin. */
  code: string;
  name: string;
  about: string;
}

/** The plan's topics, in the order the Plan page shows them. */
export const TOPICS: readonly Topic[] = [
  { code: "NC1", name: "This website", about: "Designing, building and publishing Control Room." },
  { code: "NC2", name: "The owner’s approval console", about: "The program on the owner’s computer where the agent’s requests are answered." },
  { code: "NP3", name: "Safety", about: "What a run of the agent may reach and change, and how that is held in place." },
  { code: "NS", name: "Limits for acting outside", about: "Limits held in code on what the agent may do beyond its own machine, and the formal steps a business needs later." },
  { code: "NT", name: "First real tests", about: "Offering small services for real, and writing down what was learned." },
  { code: "NM", name: "Planning and review", about: "Who plans, who does the work and who checks it." },
  { code: "NC4", name: "Leaner work", about: "Getting more done with the same amount of AI use." },
  { code: "NC3", name: "Updates of the AI tool", about: "Keeping the program the agent runs on up to date, safely." },
  { code: "NH", name: "Housekeeping", about: "Records, tests and tools that keep the system in order." },
  { code: "NE", name: "Research on AI tools", about: "Finding out what others have built and what is worth using." },
  { code: "NX", name: "Other AI models", about: "Trying models of other providers for simple work." },
  { code: "NP5", name: "Restoring from a backup", about: "Proving that a backup can really be brought back." },
  { code: "NP6", name: "Sharing files with the owner", about: "A safe way to hand finished files to the owner." },
  { code: "NP7", name: "The system’s mailbox", about: "Keeping the agent’s own mailbox connected with less work by hand." },
  { code: "NO", name: "Steps only the owner can take", about: "What needs the owner in person." },
];

export const OTHER_TOPIC: Topic = { code: "", name: "Other work", about: "Steps that belong to no topic named here." };

/** The topic of a step, by the longest beginning that fits its code. */
export function topicOf(stepId: string): Topic {
  const fits = TOPICS.filter((t) => stepId.startsWith(t.code));
  return fits.reduce((best, t) => (t.code.length > best.code.length ? t : best), OTHER_TOPIC);
}

export function stepName(stepId: string): string | null {
  return Object.hasOwn(STEP_NAMES, stepId) ? STEP_NAMES[stepId] : null;
}

/** What a run worked on: its step's name, else its topic's. */
export function runWork(run: Pick<Run, "step_id">): string {
  return run.step_id === null ? "No step recorded" : (stepName(run.step_id) ?? topicOf(run.step_id).name);
}

/** The heading of a step's page, from its code alone, so it stands before the snapshot is there. */
export function stepHeading(stepId: string): string {
  return stepName(stepId) ?? `A step of: ${topicOf(stepId).name}`;
}

/**
 * A name for each step of the plan, no two unnamed ones alike: the step's name, else its cleared title, else
 * "<topic>, step <its place among the topic's steps>".
 */
export function planNames(plan: readonly PlanStep[]): Map<string, string> {
  const counts = new Map<string, number>();
  return new Map(
    plan.map((s) => {
      const topic = topicOf(s.step_id).name;
      const place = (counts.get(topic) ?? 0) + 1;
      counts.set(topic, place);
      return [s.step_id, stepName(s.step_id) ?? s.title ?? `${topic}, step ${place}`];
    }),
  );
}
