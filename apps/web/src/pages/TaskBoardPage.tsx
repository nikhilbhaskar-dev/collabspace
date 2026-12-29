
import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Search,
  CalendarDays,
  UserRound,
  CircleDot,
} from "lucide-react";

import { api } from "../api/client";

type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

interface Task {
  id: string;
  number: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  assignees: {
    user: {
      id: string;
      name: string;
      email: string;
    };
  }[];
  labels: {
    label: {
      id: string;
      name: string;
      color: string;
    };
  }[];
}

interface Project {
  id: string;
  name: string;
  key: string;
  description: string | null;
}

const columns: { status: TaskStatus; label: string }[] = [
  { status: "TODO", label: "To do" },
  { status: "IN_PROGRESS", label: "In progress" },
  { status: "IN_REVIEW", label: "In review" },
  { status: "DONE", label: "Done" },
];

const priorityStyles: Record<TaskPriority, string> = {
  LOW: "bg-slate-500/15 text-slate-300",
  MEDIUM: "bg-blue-500/15 text-blue-300",
  HIGH: "bg-orange-500/15 text-orange-300",
  URGENT: "bg-red-500/15 text-red-300",
};

export default function TaskBoardPage() {
  const { workspaceId = "", projectId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");

  const basePath = `/workspaces/${workspaceId}/projects/${projectId}`;

  const projectQuery = useQuery({
    queryKey: ["project", workspaceId, projectId],
    queryFn: async () => {
      const response = await api.get(basePath);
      return response.data.data.project as Project;
    },
    enabled: Boolean(workspaceId && projectId),
  });

  const tasksQuery = useQuery({
    queryKey: ["tasks", workspaceId, projectId],
    queryFn: async () => {
      const response = await api.get(`${basePath}/tasks`, {
        params: {
          limit: 100,
          sortBy: "createdAt",
          order: "desc",
        },
      });

      return response.data.data.tasks as Task[];
    },
    enabled: Boolean(workspaceId && projectId),
  });

  const createTask = useMutation({
    mutationFn: async () => {
      const response = await api.post(`${basePath}/tasks`, {
        title,
        description: description.trim() || null,
        priority,
        ...(dueDate
          ? { dueDate: new Date(`${dueDate}T00:00:00`).toISOString() }
          : {}),
      });

      return response.data.data.task as Task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["tasks", workspaceId, projectId],
      });

      setTitle("");
      setDescription("");
      setPriority("MEDIUM");
      setDueDate("");
      setShowForm(false);
      setError("");
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || "Unable to create task.");
    },
  });

  const updateTask = useMutation({
    mutationFn: async ({
      taskId,
      status,
    }: {
      taskId: string;
      status: TaskStatus;
    }) => {
      const response = await api.patch(
        `${basePath}/tasks/${taskId}`,
        { status }
      );

      return response.data.data.task as Task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["tasks", workspaceId, projectId],
      });
    },
  });

  const filteredTasks = useMemo(() => {
    const tasks = tasksQuery.data ?? [];
    const value = search.trim().toLowerCase();

    if (!value) return tasks;

    return tasks.filter(
      (task) =>
        task.title.toLowerCase().includes(value) ||
        `#${task.number}`.includes(value)
    );
  }, [tasksQuery.data, search]);

  function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    createTask.mutate();
  }

  if (projectQuery.isLoading) {
    return <p className="text-slate-400">Loading project...</p>;
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6">
        <p className="text-red-400">Unable to load this project.</p>
        <Link to="/projects" className="mt-3 inline-block text-indigo-300">
          Back to projects
        </Link>
      </div>
    );
  }

  const project = projectQuery.data;

  return (
    <div className="mx-auto max-w-[1500px]">
      <Link
        to={`/projects?workspaceId=${workspaceId}`}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft size={16} />
        Back to projects
      </Link>

      <div className="mt-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm text-indigo-400">{project.key}</p>
          <h1 className="mt-2 text-3xl font-semibold">{project.name}</h1>
          <p className="mt-2 text-sm text-slate-400">
            {project.description || "Manage tasks for this project."}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tasks..."
              className="w-full rounded-lg border border-white/10 bg-slate-900 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 sm:w-56"
            />
          </div>

          <button
            onClick={() => setShowForm((value) => !value)}
            className="flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium hover:bg-indigo-400"
          >
            <Plus size={17} />
            Add task
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreateTask}
          className="mt-7 max-w-2xl space-y-4 rounded-xl border border-white/10 bg-slate-900 p-6"
        >
          <h2 className="text-lg font-semibold">Create task</h2>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Task title
            </label>
            <input
              required
              minLength={2}
              maxLength={200}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to be done?"
              className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Description
            </label>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={5000}
              rows={3}
              placeholder="Add more details..."
              className="w-full resize-none rounded-lg border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Priority
              </label>
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as TaskPriority)
                }
                className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Due date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-slate-300 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={createTask.isPending}
              className="rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium hover:bg-indigo-400 disabled:opacity-60"
            >
              {createTask.isPending ? "Creating..." : "Create task"}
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

      {tasksQuery.isLoading && (
        <p className="mt-10 text-slate-400">Loading tasks...</p>
      )}

      {tasksQuery.isError && (
        <p className="mt-10 text-red-400">Unable to load tasks.</p>
      )}

      {!tasksQuery.isLoading && !tasksQuery.isError && (
        <div className="mt-8 grid gap-5 xl:grid-cols-4">
          {columns.map((column) => {
            const columnTasks = filteredTasks.filter(
              (task) => task.status === column.status
            );

            return (
              <section
                key={column.status}
                className="min-h-72 rounded-xl border border-white/10 bg-slate-900/50 p-3"
              >
                <div className="mb-4 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <CircleDot size={16} className="text-indigo-400" />
                    <h2 className="text-sm font-semibold">{column.label}</h2>
                  </div>

                  <span className="rounded-md bg-white/5 px-2 py-1 text-xs text-slate-400">
                    {columnTasks.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {columnTasks.map((task) => (
                    <article
                      key={task.id}
                      onClick={() =>
                        navigate(`${basePath}/tasks/${task.id}`)
                      }
                      className="cursor-pointer rounded-lg border border-white/10 bg-slate-900 p-4 transition hover:border-indigo-500/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-500">
                          {project.key}-{task.number}
                        </span>

                        <span
                          className={`rounded-md px-2 py-1 text-[10px] font-medium ${priorityStyles[task.priority]}`}
                        >
                          {task.priority}
                        </span>
                      </div>

                      <h3 className="mt-3 text-sm font-medium text-slate-100">
                        {task.title}
                      </h3>

                      {task.description && (
                        <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-400">
                          {task.description}
                        </p>
                      )}

                      {/* Task labels */}
                      {task.labels?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {task.labels.map(({ label }) => (
                            <span
                              key={label.id}
                              className="rounded-full px-2 py-1 text-[10px] font-medium"
                              style={{
                                backgroundColor: `${label.color}25`,
                                color: label.color,
                              }}
                            >
                              {label.name}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        {task.dueDate && (
                          <span className="flex items-center gap-1">
                            <CalendarDays size={13} />
                            {new Date(task.dueDate).toLocaleDateString()}
                          </span>
                        )}

                        {task.assignees?.length > 0 && (
                          <span className="flex items-center gap-1">
                            <UserRound size={13} />
                            {task.assignees.length} assigned
                          </span>
                        )}
                      </div>

                      {/* Assignee names */}
                      {task.assignees?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1">
                          {task.assignees.map(({ user }) => (
                            <span
                              key={user.id}
                              className="rounded-md bg-white/5 px-2 py-1 text-[10px] text-slate-300"
                            >
                              {user.name}
                            </span>
                          ))}
                        </div>
                      )}

                      <select
                        value={task.status}
                        disabled={updateTask.isPending}
                        onClick={(event) => event.stopPropagation()}
                        onChange={(event) =>
                          updateTask.mutate({
                            taskId: task.id,
                            status: event.target.value as TaskStatus,
                          })
                        }
                        className="mt-4 w-full rounded-md border border-white/10 bg-slate-950 px-2 py-2 text-xs text-slate-300 outline-none focus:border-indigo-500"
                      >
                        {columns.map((option) => (
                          <option
                            key={option.status}
                            value={option.status}
                          >
                            Move to: {option.label}
                          </option>
                        ))}
                      </select>
                    </article>
                  ))}

                  {columnTasks.length === 0 && (
                    <div className="rounded-lg border border-dashed border-white/10 px-3 py-8 text-center text-xs text-slate-500">
                      No tasks here
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
