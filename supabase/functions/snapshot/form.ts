// The snapshot: the one shape of data this app shows (schema 1).
// It mirrors the allow-list of the system's snapshot builder field by field. Data from outside the bundle (the
// recorded fixture now, the database later) is checked by parseSnapshot before any screen sees it, so a field that
// is not on the list, or a value out of its form, never reaches the page.

export const SCHEMA = 1;

export type IsoTime = string; // YYYY-MM-DDTHH:MM:SSZ (UTC)

export interface UsageWindow {
  pct: number; // 0..100
  resets_at: IsoTime;
}

export interface Usage {
  five_hour: UsageWindow;
  seven_day: UsageWindow;
}

export const PART_KINDS = ["scheduled job", "service", "socket", "guard", "link", "store"] as const;
export type PartKind = (typeof PART_KINDS)[number];

export const PART_STATES = ["ok", "warning", "down", "unknown"] as const;
export type PartState = (typeof PART_STATES)[number];

export interface Part {
  id: string;
  name: string;
  kind: PartKind;
  state: PartState;
  read_at: IsoTime | null;
}

export interface Edge {
  from: string;
  to: string;
}

export const RUN_KINDS = ["work", "review", "answer", "check"] as const;
export type RunKind = (typeof RUN_KINDS)[number];

export const RUN_RESULTS = ["done", "failed", "stopped", "no step"] as const;
export type RunResult = (typeof RUN_RESULTS)[number];

export interface Run {
  run_id: string; // YYYYMMDDTHHMMSSZ
  step_id: string | null;
  kind: RunKind;
  start: IsoTime;
  end: IsoTime | null;
  duration_s: number | null; // wall time: end minus start in whole seconds; null exactly when end is null
  result: RunResult; // "no step" exactly when step_id is null
}

export const STEP_STATUSES = ["open", "in work", "waiting", "done"] as const;
export type StepStatus = (typeof STEP_STATUSES)[number];

// runner: a line the runner itself starts when it is due (a review or an answer run).
export const WAIT_KINDS = ["owner", "date", "step", "runner"] as const;
export type WaitKind = (typeof WAIT_KINDS)[number];

export interface PlanStep {
  step_id: string;
  parent_id: string | null; // always a step listed before this one
  status: StepStatus;
  waiting: WaitKind | null; // only when status is "waiting"
  title: string | null;
}

export const STAGES = ["planning", "building", "checkpoint", "final", "done"] as const;
export type Stage = (typeof STAGES)[number];

export interface Project {
  id: string;
  stage: Stage;
  latest_step: string | null;
}

export interface Snapshot {
  as_of: IsoTime;
  schema: typeof SCHEMA;
  usage: Usage | null;
  parts: Part[];
  edges: Edge[];
  runs: Run[];
  plan: PlanStep[];
  projects: Project[];
}

export class SnapshotError extends Error {
  readonly where: string;
  constructor(where: string) {
    // The message names the place only, never the value (a bad value is not repeated on the page).
    super(`snapshot not in its form at ${where}`);
    this.name = "SnapshotError";
    this.where = where;
  }
}

const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
export const RUN_ID_RE = /^\d{8}T\d{6}Z$/;
export const STEP_ID_RE = /^[A-Z][A-Za-z]{0,5}\.?[0-9][0-9A-Za-z.]{0,14}$/;
export const PART_ID_RE = /^[a-z][a-z-]{1,30}$/;
const NAME_RE = /^[A-Za-z][A-Za-z -]{0,39}$/;
const TITLE_RE = /^[A-Za-z0-9 ,.:;'()&+-]{1,80}$/;

type Obj = Record<string, unknown>;

function fail(where: string): never {
  throw new SnapshotError(where);
}

function object(v: unknown, keys: readonly string[], where: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(where);
  const have = Object.keys(v).sort();
  const want = [...keys].sort();
  if (have.length !== want.length || have.some((k, i) => k !== want[i])) fail(where);
  return v as Obj;
}

function list(v: unknown, where: string): unknown[] {
  if (!Array.isArray(v)) fail(where);
  return v;
}

function text(v: unknown, re: RegExp, where: string): string {
  if (typeof v !== "string" || !re.test(v)) fail(where);
  return v;
}

function orNull<T>(v: unknown, check: (v: unknown) => T): T | null {
  return v === null ? null : check(v);
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], where: string): T {
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) fail(where);
  return v as T;
}

function time(v: unknown, where: string): IsoTime {
  const s = text(v, TIME_RE, where);
  // A day or hour that does not exist (30 February, 24:00) is moved on by Date, so it does not come back the same.
  const t = new Date(s);
  if (Number.isNaN(t.getTime()) || t.toISOString() !== s.replace("Z", ".000Z")) fail(where);
  return s;
}

function number(v: unknown, min: number, max: number, where: string, integer = false): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) fail(where);
  if (integer && !Number.isInteger(v)) fail(where);
  return v;
}

function usageWindow(v: unknown, where: string): UsageWindow {
  const o = object(v, ["pct", "resets_at"], where);
  return { pct: number(o.pct, 0, 100, `${where}.pct`), resets_at: time(o.resets_at, `${where}.resets_at`) };
}

/** Checks an unknown value against the snapshot's form and returns it typed; throws SnapshotError otherwise. */
export function parseSnapshot(value: unknown): Snapshot {
  const top = object(value, ["as_of", "schema", "usage", "parts", "edges", "runs", "plan", "projects"], "top");
  if (top.schema !== SCHEMA) fail("schema");

  const usage = orNull(top.usage, (u) => {
    const o = object(u, ["five_hour", "seven_day"], "usage");
    return { five_hour: usageWindow(o.five_hour, "usage.five_hour"), seven_day: usageWindow(o.seven_day, "usage.seven_day") };
  });

  const parts = list(top.parts, "parts").map((p, i): Part => {
    const w = `parts[${i}]`;
    const o = object(p, ["id", "name", "kind", "state", "read_at"], w);
    return {
      id: text(o.id, PART_ID_RE, `${w}.id`),
      name: text(o.name, NAME_RE, `${w}.name`),
      kind: oneOf(o.kind, PART_KINDS, `${w}.kind`),
      state: oneOf(o.state, PART_STATES, `${w}.state`),
      read_at: orNull(o.read_at, (t) => time(t, `${w}.read_at`)),
    };
  });
  const partIds = new Set(parts.map((p) => p.id));
  if (partIds.size !== parts.length) fail("parts: a repeated id");

  const edges = list(top.edges, "edges").map((e, i): Edge => {
    const w = `edges[${i}]`;
    const o = object(e, ["from", "to"], w);
    return { from: text(o.from, PART_ID_RE, `${w}.from`), to: text(o.to, PART_ID_RE, `${w}.to`) };
  });

  const runs = list(top.runs, "runs").map((r, i): Run => {
    const w = `runs[${i}]`;
    const o = object(r, ["run_id", "step_id", "kind", "start", "end", "duration_s", "result"], w);
    const run: Run = {
      run_id: text(o.run_id, RUN_ID_RE, `${w}.run_id`),
      step_id: orNull(o.step_id, (s) => text(s, STEP_ID_RE, `${w}.step_id`)),
      kind: oneOf(o.kind, RUN_KINDS, `${w}.kind`),
      start: time(o.start, `${w}.start`),
      end: orNull(o.end, (t) => time(t, `${w}.end`)),
      duration_s: orNull(o.duration_s, (d) => number(d, 0, 10 ** 7, `${w}.duration_s`, true)),
      result: oneOf(o.result, RUN_RESULTS, `${w}.result`),
    };
    if ((run.result === "no step") !== (run.step_id === null)) fail(`${w}: result and step`);
    if ((run.end === null) !== (run.duration_s === null)) fail(`${w}: duration and end`);
    if (run.end !== null && run.duration_s !== Math.trunc((Date.parse(run.end) - Date.parse(run.start)) / 1000)) {
      fail(`${w}: duration is not end minus start`);
    }
    return run;
  });

  const seen = new Set<string>();
  const plan = list(top.plan, "plan").map((s, i): PlanStep => {
    const w = `plan[${i}]`;
    const o = object(s, ["step_id", "parent_id", "status", "waiting", "title"], w);
    const step: PlanStep = {
      step_id: text(o.step_id, STEP_ID_RE, `${w}.step_id`),
      parent_id: orNull(o.parent_id, (p) => text(p, STEP_ID_RE, `${w}.parent_id`)),
      status: oneOf(o.status, STEP_STATUSES, `${w}.status`),
      waiting: orNull(o.waiting, (k) => oneOf(k, WAIT_KINDS, `${w}.waiting`)),
      title: orNull(o.title, (t) => text(t, TITLE_RE, `${w}.title`)),
    };
    if (seen.has(step.step_id)) fail(`${w}.step_id: repeated`);
    if (step.parent_id !== null && !seen.has(step.parent_id)) fail(`${w}.parent_id: not listed before`);
    if (step.waiting !== null && step.status !== "waiting") fail(`${w}.waiting: step is not waiting`);
    seen.add(step.step_id);
    return step;
  });

  const projects = list(top.projects, "projects").map((p, i): Project => {
    const w = `projects[${i}]`;
    const o = object(p, ["id", "stage", "latest_step"], w);
    return {
      id: text(o.id, PART_ID_RE, `${w}.id`),
      stage: oneOf(o.stage, STAGES, `${w}.stage`),
      latest_step: orNull(o.latest_step, (s) => text(s, STEP_ID_RE, `${w}.latest_step`)),
    };
  });

  return { as_of: time(top.as_of, "as_of"), schema: SCHEMA, usage, parts, edges, runs, plan, projects };
}

/**
 * The plan step a run worked on, or null: a run's step may have left the plan (finished steps move to the
 * system's history file, which the snapshot never reads), so a screen shows its id without a link.
 */
export function planStepOf(snap: Snapshot, run: Run): PlanStep | null {
  if (run.step_id === null) return null;
  return snap.plan.find((s) => s.step_id === run.step_id) ?? null;
}
