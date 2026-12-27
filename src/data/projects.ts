import { STAGES, type Project, type Stage } from "./snapshot";

/** "control-room" -> "Control Room": the snapshot has ids only, by its allow-list. */
export function projectName(project: Project): string {
  const words = project.id.split("-").filter((w) => w !== "");
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/** Where a stage lies for a project: behind it, where it stands, or still ahead. */
export function stageAt(project: Project, stage: Stage): "past" | "current" | "ahead" {
  const diff = STAGES.indexOf(stage) - STAGES.indexOf(project.stage);
  return diff < 0 ? "past" : diff === 0 ? "current" : "ahead";
}
