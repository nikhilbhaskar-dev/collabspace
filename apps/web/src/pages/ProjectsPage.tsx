
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Plus,
  FolderKanban,
  ArrowRight,
  Users,
} from "lucide-react";


import { api } from "../api/client";

interface Workspace {
  id: string;
  name: string;
  description: string | null;
}

interface Project {
  id: string;
  name: string;
  description: string | null;
  key: string;
  color?: string | null;
}

export default function ProjectsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialWorkspaceId = searchParams.get("workspaceId") || "";

  const [selectedWorkspaceId, setSelectedWorkspaceId] =
    useState(initialWorkspaceId);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectKey, setProjectKey] = useState("");
  const [error, setError] = useState("");

  // Fetch all workspaces
  const workspacesQuery = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const response = await api.get("/workspaces");
      return response.data.data.workspaces as Workspace[];
    },
  });

  const workspaces = workspacesQuery.data ?? [];

  // Select the first workspace if none is selected
  const activeWorkspaceId =
    selectedWorkspaceId || workspaces[0]?.id || "";

  // Fetch projects belonging to the selected workspace
  const projectsQuery = useQuery({
    queryKey: ["projects", activeWorkspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${activeWorkspaceId}/projects`
      );

      return response.data.data.projects as Project[];
    },
    enabled: Boolean(activeWorkspaceId),
  });

  // Create a project
  const createProject = useMutation({
    mutationFn: async () => {
      const response = await api.post(
        `/workspaces/${activeWorkspaceId}/projects`,
        {
          name,
          description: description.trim() || null,
          ...(projectKey.trim()
            ? { key: projectKey.trim().toUpperCase() }
            : {}),
        }
      );

      return response.data.data.project as Project;
    },

    onSuccess: (project) => {
      queryClient.invalidateQueries({
        queryKey: ["projects", activeWorkspaceId],
      });

      setName("");
      setDescription("");
      setProjectKey("");
      setShowForm(false);
      setError("");

      // Open the newly created project
      navigate(
        `/workspaces/${activeWorkspaceId}/projects/${project.id}`
      );
    },

    onError: (err: any) => {
      setError(
        err.response?.data?.message || "Unable to create project."
      );
    },
  });

  function handleCreateProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    createProject.mutate();
  }

  if (workspacesQuery.isLoading) {
    return <p className="text-slate-400">Loading workspaces...</p>;
  }

  if (workspacesQuery.isError) {
    return (
      <p className="text-red-400">
        Unable to load workspaces.
      </p>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-slate-900 p-8 text-center">
        <FolderKanban
          size={36}
          className="mx-auto text-slate-500"
        />
        <h2 className="mt-4 text-lg font-semibold">
          No workspaces found
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Create a workspace before creating projects.
        </p>
        <button
          onClick={() => navigate("/workspaces")}
          className="mt-5 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium hover:bg-indigo-400"
        >
          Go to workspaces
        </button>
      </div>
    );
  }

  const projects = projectsQuery.data ?? [];

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-semibold">Projects</h1>
          <p className="mt-2 text-sm text-slate-400">
            Organize and manage your workspace projects.
          </p>
        </div>

        <button
          onClick={() => setShowForm((value) => !value)}
          className="flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium hover:bg-indigo-400"
        >
          <Plus size={17} />
          Create project
        </button>
      </div>

      {/* Workspace selector */}
      <div className="mt-7 max-w-sm">
        <label className="mb-2 block text-sm text-slate-400">
          Select workspace
        </label>

        <select
          value={activeWorkspaceId}
          onChange={(event) => {
            setSelectedWorkspaceId(event.target.value);
            navigate(`/projects?workspaceId=${event.target.value}`, {
              replace: true,
            });
          }}
          className="w-full rounded-lg border border-white/10 bg-slate-900 px-4 py-3 text-sm outline-none focus:border-indigo-500"
        >
          {workspaces.map((workspace) => (
            <option key={workspace.id} value={workspace.id}>
              {workspace.name}
            </option>
          ))}
        </select>
      </div>

      {/* Create project form */}
      {showForm && (
        <form
          onSubmit={handleCreateProject}
          className="mt-7 max-w-xl space-y-4 rounded-xl border border-white/10 bg-slate-900 p-6"
        >
          <h2 className="text-lg font-semibold">
            Create new project
          </h2>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Project name
            </label>
            <input
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Website Redesign"
              className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Project key (optional)
            </label>
            <input
              maxLength={10}
              value={projectKey}
              onChange={(event) =>
                setProjectKey(event.target.value.toUpperCase())
              }
              placeholder="e.g. WEB"
              className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-sm uppercase outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Description
            </label>
            <textarea
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this project about?"
              className="w-full resize-none rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          {error && (
            <p className="text-sm text-red-400">{error}</p>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={createProject.isPending}
              className="rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium hover:bg-indigo-400 disabled:opacity-60"
            >
              {createProject.isPending
                ? "Creating..."
                : "Create project"}
            </button>

            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Project list */}
      <div className="mt-8">
        {projectsQuery.isLoading && (
          <p className="text-slate-400">Loading projects...</p>
        )}

        {projectsQuery.isError && (
          <p className="text-red-400">
            Unable to load projects.
          </p>
        )}

        {!projectsQuery.isLoading &&
          !projectsQuery.isError &&
          projects.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/10 p-10 text-center">
              <FolderKanban
                size={36}
                className="mx-auto text-slate-500"
              />
              <h2 className="mt-4 font-medium">
                No projects yet
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Create your first project to get started.
              </p>
            </div>
          )}

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <div
              key={project.id}
              className="rounded-xl border border-white/10 bg-slate-900 p-5 transition hover:border-indigo-500/40"
            >
              <div className="flex items-start justify-between">
                <div className="rounded-lg bg-indigo-500/10 p-3 text-indigo-400">
                  <FolderKanban size={21} />
                </div>

                <span className="rounded-md bg-white/5 px-2 py-1 text-xs text-slate-400">
                  {project.key}
                </span>
              </div>

              <h2 className="mt-5 text-lg font-semibold">
                {project.name}
              </h2>

              <p className="mt-2 min-h-10 text-sm leading-5 text-slate-400">
                {project.description || "No description provided."}
              </p>

              <div className="mt-5 flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  <Users size={14} />
                  Project workspace
                </span>

                <button
                  onClick={() =>
                    navigate(
                      `/workspaces/${activeWorkspaceId}/projects/${project.id}`
                    )
                  }
                  className="flex items-center gap-2 text-sm text-indigo-300 hover:text-indigo-200"
                >
                  Open project
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
