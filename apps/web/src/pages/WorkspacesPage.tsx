import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Plus, UserCog } from "lucide-react";

import {
  Button,
  buttonClass,
  EmptyState,
  LoadError,
  LoadingBlocks,
  PageHeader,
} from "../components/ui";
import WorkspaceDialog from "../components/WorkspaceDialog";
import { titleCase } from "../lib/format";
import { usePageTitle, useWorkspaces } from "../lib/hooks";

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

export default function WorkspacesPage() {
  usePageTitle("Workspaces");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [creating, setCreating] = useState(params.has("new"));
  const workspaces = useWorkspaces();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Workspaces"
        description="Each workspace has its own members and projects."
      >
        <Link to="/invitations/accept" className={buttonClass("secondary")}>
          Join with a token
        </Link>
        <Button onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden />
          New workspace
        </Button>
      </PageHeader>

      <div className="mt-6">
        {workspaces.isPending ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <LoadingBlocks />
          </div>
        ) : workspaces.isError ? (
          <LoadError error={workspaces.error} onRetry={() => void workspaces.refetch()} />
        ) : workspaces.data.length === 0 ? (
          <EmptyState
            title="No workspaces yet"
            description="Create a workspace for your team, then add projects and invite people."
          >
            <Button onClick={() => setCreating(true)}>Create a workspace</Button>
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {workspaces.data.map((workspace) => (
              <li
                key={workspace.id}
                className="relative flex flex-col rounded-xl border border-line bg-surface p-5 transition-colors duration-150 hover:border-control"
              >
                <h2 className="text-lg font-bold break-words">
                  {/* The link covers the whole card. */}
                  <Link
                    to={`/projects?workspaceId=${workspace.id}`}
                    className="after:absolute after:inset-0 after:rounded-xl"
                  >
                    {workspace.name}
                  </Link>
                </h2>
                {workspace.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-muted">
                    {workspace.description}
                  </p>
                )}
                <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                  <p className="text-xs leading-5 text-muted">
                    {plural(workspace._count.projects, "project")} ·{" "}
                    {plural(workspace._count.members, "member")}
                    <br />
                    Your role: {titleCase(workspace.role)}
                  </p>
                  <Link
                    to={`/workspaces/${workspace.id}`}
                    aria-label={`Manage ${workspace.name}`}
                    className={`${buttonClass("secondary")} relative`}
                  >
                    <UserCog size={16} aria-hidden />
                    Manage
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {creating && (
        <WorkspaceDialog
          onClose={() => setCreating(false)}
          onSaved={({ id }) => navigate(`/projects?workspaceId=${id}`)}
        />
      )}
    </div>
  );
}
