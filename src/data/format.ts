// Times and lengths as text. Fixed formats in UTC, so a page reads the same in every browser and every test.

/** "2026-12-07T07:23:40Z" -> "2026-12-07 07:23 UTC" */
export function formatTime(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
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
