import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";

import { get } from "../api/client";
import ProjectDialog from "../components/ProjectDialog";
import {
  Button,
  buttonClass,
  EmptyState,
  LoadError,
  LoadingBlocks,
  PageHeader,
  ProgressBar,
  ProjectTile,
} from "../components/ui";
import { usePageTitle, useWorkspaces } from "../lib/hooks";
import type { ProjectListItem } from "../lib/types";

export default function ProjectsPage() {
  usePageTitle("Projects");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(params.has("new"));

  const workspaces = useWorkspaces();
  const requestedId = params.get("workspaceId");
  const workspace =
    workspaces.data?.find(({ id }) => id === requestedId) ?? workspaces.data?.[0];
  const canCreate = workspace !== undefined && workspace.role !== "VIEWER";

  const projects = useQuery({
    queryKey: ["projects", workspace?.id],
    queryFn: async () =>
      (
        await get<{ projects: ProjectListItem[] }>(
          `/workspaces/${workspace!.id}/projects`
        )
      ).projects,
    enabled: workspace !== undefined,
  });

  const failed = workspaces.isError ? workspaces : projects.isError ? projects : null;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Projects">
        {workspaces.data && workspaces.data.length > 0 && (
          <select
            aria-label="Workspace"
            value={workspace!.id}
            onChange={(event) =>
              setParams({ workspaceId: event.target.value }, { replace: true })
            }
            className="control w-auto max-w-60"
          >
            {workspaces.data.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
        {canCreate && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={18} aria-hidden />
            New project
          </Button>
        )}
      </PageHeader>

      <div className="mt-6">
        {failed ? (
          <LoadError error={failed.error} onRetry={() => void failed.refetch()} />
        ) : workspaces.data?.length === 0 ? (
          <EmptyState
            title="Projects live in a workspace"
            description="Create a workspace first, then add projects to it."
          >
            <Link to="/workspaces?new=1" className={buttonClass()}>
              Create a workspace
            </Link>
          </EmptyState>
        ) : !projects.data ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <LoadingBlocks />
          </div>
        ) : projects.data.length === 0 ? (
          <EmptyState
            title={`No projects in ${workspace!.name}`}
            description={
              canCreate
                ? "Create a project to get a task board your whole workspace can use."
                : "Projects you're added to will appear here."
            }
          >
            {canCreate && (
              <Button onClick={() => setCreating(true)}>Create a project</Button>
            )}
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {projects.data.map((project) => (
              <li key={project.id}>
                <Link
                  to={`/workspaces/${workspace!.id}/projects/${project.id}`}
                  className="flex h-full flex-col rounded-xl border border-line bg-surface p-5 transition-colors duration-150 hover:border-control"
                >
                  <div className="flex items-center gap-3">
                    <ProjectTile project={project} />
                    <h2 className="min-w-0 font-bold break-words">{project.name}</h2>
                  </div>
                  {project.description && (
                    <p className="mt-3 line-clamp-2 text-sm text-muted">
                      {project.description}
                    </p>
                  )}
                  <div className="mt-auto pt-5">
                    <ProgressBar counts={project.taskCounts} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {creating && canCreate && (
        <ProjectDialog
          workspaceId={workspace.id}
          onClose={() => setCreating(false)}
          onSaved={({ id }) => navigate(`/workspaces/${workspace.id}/projects/${id}`)}
        />
      )}
    </div>
  );
}
