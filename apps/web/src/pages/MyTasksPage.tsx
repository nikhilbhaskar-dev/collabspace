import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";

import { get } from "../api/client";
import DueDate from "../components/DueDate";
import Segmented from "../components/Segmented";
import {
  EmptyState,
  LabelChip,
  LoadError,
  LoadingBlocks,
  PageHeader,
  PriorityLabel,
  StatusLabel,
} from "../components/ui";
import { usePageTitle } from "../lib/hooks";
import type { MyTask } from "../lib/types";

export default function MyTasksPage() {
  usePageTitle("My tasks");
  const [params, setParams] = useSearchParams();
  const show = params.get("show") === "done" ? "done" : "open";

  const query = useQuery({
    queryKey: ["my-tasks"],
    queryFn: async () => (await get<{ tasks: MyTask[] }>("/me/tasks")).tasks,
  });

  const tasks = (query.data ?? []).filter(
    (task) => (task.status === "DONE") === (show === "done")
  );

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="My tasks"
        description="Everything assigned to you, across all projects."
      >
        <Segmented
          legend="Show tasks"
          value={show}
          onChange={(value) =>
            setParams(value === "done" ? { show: "done" } : {}, { replace: true })
          }
          options={[
            { value: "open", label: "Open" },
            { value: "done", label: "Done" },
          ]}
        />
      </PageHeader>

      <div className="mt-6 space-y-3">
        {query.isPending ? (
          <LoadingBlocks count={5} className="h-16" />
        ) : query.isError ? (
          <LoadError error={query.error} onRetry={() => void query.refetch()} />
        ) : tasks.length === 0 ? (
          <EmptyState
            title={show === "done" ? "No completed tasks yet" : "You're all caught up"}
            description={
              show === "done"
                ? "Tasks you finish will be listed here."
                : "Tasks assigned to you will show up here, soonest due date first."
            }
          />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {tasks.map((task) => (
              <li key={task.id}>
                <Link
                  to={`/workspaces/${task.project.workspaceId}/projects/${task.project.id}/tasks/${task.id}`}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors duration-150 -outline-offset-2 hover:bg-sunken md:flex-row md:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">{task.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {task.project.key}-{task.number} · {task.project.name} ·{" "}
                      {task.project.workspace.name}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {task.labels.map(({ label }) => (
                      <LabelChip key={label.id} {...label} />
                    ))}
                    <DueDate task={task} />
                    <PriorityLabel priority={task.priority} />
                    <StatusLabel status={task.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
