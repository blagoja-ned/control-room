// The words the pages use for the snapshot's own terms: one word for one thing, the same on every page.

import type { PartKind, PartState, Run, RunKind, RunResult, Stage, StepStatus } from "./snapshot";

export const KIND_LABELS: Record<RunKind, string> = {
  work: "Doing the work",
  check: "Checking another run's work",
  review: "Reviewing recent work",
  answer: "Answering a question",
};

/** "done" in the snapshot says only that the run ended as it should, not that its step was finished. */
export const RESULT_LABELS: Record<RunResult, string> = {
  done: "Ended normally",
  failed: "Ended with an error",
  stopped: "Stopped or not started",
  "no step": "Not recorded",
};

/** A run's result in words; a run that has not ended has none yet. */
export function resultText(run: Pick<Run, "end" | "result">): string {
  return run.end === null ? "Still running" : RESULT_LABELS[run.result];
}

export const STATUS_LABELS: Record<StepStatus, string> = {
  open: "Not started",
  "in work": "In progress",
  waiting: "Waiting",
  done: "Done",
};

export const STATE_LABELS: Record<PartState, string> = {
  ok: "working",
  warning: "needs a look",
  down: "not working",
  unknown: "not measured",
};

export const PART_KIND_LABELS: Record<PartKind, string> = {
  "scheduled job": "runs on a timer",
  service: "always on",
  socket: "waits for a call",
  guard: "safety check",
  link: "connection",
  store: "storage",
};

export const STAGE_LABELS: Record<Stage, string> = {
  planning: "planning",
  building: "building",
  checkpoint: "first showing",
  final: "final version",
  done: "done",
};

/** What each part is for. The names are the snapshot's own; they stand here too for a page's heading. */
export const PARTS: Readonly<Record<string, { name: string; about: string }>> = {
  runner: { name: "Run scheduler", about: "Starts the agent's runs and gives each one its step." },
  tests: { name: "Test watch", about: "Runs the automated tests when the system's code has changed, and at least once a day." },
  backups: { name: "Backups", about: "Keeps encrypted copies of the system's files." },
  "backup-copy": { name: "Off-site backup copy", about: "Sends the newest backup to a second place, off the machine." },
  "owner-channel": { name: "Owner channel", about: "Carries messages, requests and reports between the agent and its owner." },
  "usage-guard": { name: "Usage guard", about: "Stops new work before the AI subscription's limit is used up." },
  "broker-link": { name: "Broker link", about: "The connection to the approval service on the owner's own computer." },
  "knowledge-store": { name: "Knowledge store", about: "The plan, notes and records the agent reads and writes." },
};

export function partAbout(id: string): string | null {
  return Object.hasOwn(PARTS, id) ? PARTS[id].about : null;
}

/** What each project is. */
export const PROJECT_ABOUT: Readonly<Record<string, string>> = {
  "control-room": "This website: a read-only view of the system.",
};
