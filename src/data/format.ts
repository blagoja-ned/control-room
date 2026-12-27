// Times and lengths as text. Fixed formats in UTC, so a page reads the same in every browser and every test.

import { dayText } from "./core";

/** "2026-12-07T07:23:40Z" -> "7 Dec, 07:23" */
export function formatMoment(iso: string): string {
  return `${dayText(iso)}, ${iso.slice(11, 16)}`;
}

/** "2026-12-07T07:23:40Z" -> "7 Dec 2026, 07:23 UTC" */
export function formatTime(iso: string): string {
  return `${dayText(iso)} ${iso.slice(0, 4)}, ${iso.slice(11, 16)} UTC`;
}

/** 3725 -> "1 h 2 min"; 42 -> "42 s"; null -> "running" */
export function formatDuration(seconds: number | null): string {
  if (seconds === null) return "running";
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** A run's id is the moment it started: "20261207T072340Z" -> "2026-12-07T07:23:40Z"; null when it is no real moment. */
export function startOfRunId(runId: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(runId);
  if (m === null) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}
