import { Link } from "react-router";
import { Page } from "../components/Page";
import { Empty, SnapshotGate } from "../components/states";
import { projectName, stageAt } from "../data/projects";
import { STAGES, type Project, type Snapshot } from "../data/snapshot";

function StageTrack({ project }: { project: Project }) {
  return (
    <ol className="stages" aria-label={`Stages of ${projectName(project)}`}>
      {STAGES.map((stage) => (
        <li key={stage} data-at={stageAt(project, stage)} aria-current={stage === project.stage ? "step" : undefined}>
          {stage}
        </li>
      ))}
    </ol>
  );
}

function LatestStep({ project, snapshot }: { project: Project; snapshot: Snapshot }) {
  if (project.latest_step === null) return <>none yet</>;
  // as for a run: a finished step may have left the plan, and then has no page to link to
  const inPlan = snapshot.plan.some((s) => s.step_id === project.latest_step);
  return inPlan ? <Link to={`/plan/${project.latest_step}`}>{project.latest_step}</Link> : <>{project.latest_step}</>;
}

function ProjectsBody({ snapshot }: { snapshot: Snapshot }) {
  if (snapshot.projects.length === 0) return <Empty>No projects in this snapshot.</Empty>;
  return (
    <>
      <p className="lead">What the system is building, how far each project is, and the last step worked on.</p>
      <ul className="projects" aria-label="Projects">
        {snapshot.projects.map((p) => (
          <li key={p.id}>
            <h2>{projectName(p)}</h2>
            <StageTrack project={p} />
            <p>
              Latest step: <LatestStep project={p} snapshot={snapshot} />
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Projects() {
  return (
    <Page title="Projects">
      <SnapshotGate>{(snapshot) => <ProjectsBody snapshot={snapshot} />}</SnapshotGate>
    </Page>
  );
}
