import { STAGES, type Project, type Stage } from "./snapshot";

/** "control-room" -> "Control room": the snapshot has ids only, by its allow-list. */
export function projectName(project: Project): string {
  const words = project.id.replaceAll("-", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Where a stage lies for a project: behind it, where it stands, or still ahead. */
export function stageAt(project: Project, stage: Stage): "past" | "current" | "ahead" {
  const diff = STAGES.indexOf(stage) - STAGES.indexOf(project.stage);
  return diff < 0 ? "past" : diff === 0 ? "current" : "ahead";
}
