import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { get } from "../api/client";
import DueDate from "../components/DueDate";
import {
  Avatar,
  buttonClass,
  EmptyState,
  LoadError,
  LoadingBlocks,
  PageHeader,
  Panel,
  PriorityLabel,
  ProgressBar,
  ProjectTile,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { describeChange, timeAgo } from "../lib/format";
import { usePageTitle } from "../lib/hooks";
import type { Overview, ProjectSummary } from "../lib/types";

const projectPath = (project: ProjectSummary) =>
  `/workspaces/${project.workspaceId}/projects/${project.id}`;

export default function DashboardPage() {
  usePageTitle("Overview");
  const { user } = useAuth();
  const overview = useQuery({
    queryKey: ["overview"],
    queryFn: () => get<Overview>("/me/overview"),
  });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={`Hello, ${user!.name.split(" ")[0]}`} />
      <div className="mt-6">
        {overview.isPending ? (
          <div className="grid gap-5 lg:grid-cols-2">
            <LoadingBlocks count={4} className="h-56" />
          </div>
        ) : overview.isError ? (
          <LoadError error={overview.error} onRetry={() => void overview.refetch()} />
        ) : (
          <Content overview={overview.data} />
        )}
      </div>
    </div>
  );
}

function Content({ overview }: { overview: Overview }) {
  const { stats, upcoming, projects, activity } = overview;

  if (stats.workspaces === 0) {
    return (
      <EmptyState
        title="Start with a workspace"
        description="A workspace holds your team and its projects. Create one, or open an invitation link someone sent you."
      >
        <Link to="/workspaces?new=1" className={buttonClass()}>
          Create a workspace
        </Link>
      </EmptyState>
    );
  }

  const figures = [
    { label: "Open tasks", value: stats.openTasks, to: "/tasks" },
    { label: "Completed tasks", value: stats.completedTasks, to: "/tasks?show=done" },
    { label: "Projects", value: stats.projects, to: "/projects" },
    { label: "Workspaces", value: stats.workspaces, to: "/workspaces" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        {figures.map(({ label, value, to }) => (
          <Link
            key={label}
            to={to}
            className="flex flex-col-reverse bg-surface px-5 py-4 transition-colors duration-150 -outline-offset-2 hover:bg-sunken"
          >
            <span className="text-sm text-muted">{label}</span>
            <span className="text-3xl font-bold tabular-nums">{value}</span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[3fr_2fr]">
        <Panel
          title="Up next for you"
          action={
            <Link to="/tasks" className="text-sm font-semibold text-brand-ink hover:underline">
              All my tasks
            </Link>
          }
        >
          {upcoming.length === 0 ? (
            <p className="py-6 text-sm text-muted">
              Nothing is assigned to you right now. Tasks appear here as soon
              as someone assigns them to you.
            </p>
          ) : (
            <ul className="-mx-2">
              {upcoming.map((task) => (
                <li key={task.id}>
                  <Link
                    to={`${projectPath(task.project)}/tasks/${task.id}`}
                    className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-sunken"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{task.title}</p>
                      <p className="truncate text-xs text-muted">
                        {task.project.key}-{task.number} · {task.project.name}
                      </p>
                    </div>
                    <DueDate task={task} />
                    <span className="hidden w-20 sm:block">
                      <PriorityLabel priority={task.priority} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Projects">
          {projects.length === 0 ? (
            <div className="py-4 text-sm text-muted">
              <p>No projects yet.</p>
              <Link
                to="/projects?new=1"
                className="mt-2 inline-block font-semibold text-brand-ink underline underline-offset-4"
              >
                Create the first one
              </Link>
            </div>
          ) : (
            <ul className="-mx-2">
              {projects.map((project) => (
                <li key={project.id}>
                  <Link
                    to={projectPath(project)}
                    className="flex items-center gap-3 rounded-lg p-2 transition-colors duration-150 hover:bg-sunken"
                  >
                    <ProjectTile project={project} />
                    <div className="min-w-0 flex-1">
                      <p className="mb-1.5 truncate text-sm font-semibold">{project.name}</p>
                      <ProgressBar counts={project.taskCounts} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {activity.length > 0 && (
        <Panel title="Recent activity">
          <ul className="space-y-4">
            {activity.map((item) => (
              <li key={item.id} className="flex gap-3 text-sm">
                <Avatar name={item.changedBy.name} />
                <div className="min-w-0">
                  <p className="break-words">
                    <span className="font-semibold">{item.changedBy.name}</span>{" "}
                    {describeChange(item)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    <Link
                      to={`${projectPath(item.task.project)}/tasks/${item.task.id}`}
                      className="font-semibold hover:text-ink hover:underline"
                    >
                      {item.task.project.key}-{item.task.number} {item.task.title}
                    </Link>{" "}
                    · {timeAgo(item.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
