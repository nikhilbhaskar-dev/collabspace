import { useState, type DragEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MessageSquare, Plus, Search } from "lucide-react";

import { api, errorMessage, get } from "../api/client";
import DueDate from "../components/DueDate";
import ProjectDialog from "../components/ProjectDialog";
import ProjectMembersDialog from "../components/ProjectMembersDialog";
import TaskDialog from "../components/TaskDialog";
import {
  Avatar,
  Button,
  ConfirmDialog,
  IconButton,
  LabelChip,
  LoadError,
  LoadingBlocks,
  PageHeader,
  PriorityLabel,
} from "../components/ui";
import { useToast } from "../context/ToastContext";
import { PRIORITIES, STATUSES } from "../lib/format";
import { useAction, usePageTitle } from "../lib/hooks";
import { useAssignablePeople, useProject } from "../lib/project";
import type { Task, TaskStatus } from "../lib/types";

// The API returns at most 100 tasks per page; a board needs all of them.
async function fetchAllTasks(path: string) {
  const tasks: Task[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const result = await get<{
      tasks: Task[];
      pagination: { totalPages: number };
    }>(`${path}/tasks`, { limit: 100, page, sortBy: "number", order: "desc" });
    tasks.push(...result.tasks);
    totalPages = result.pagination.totalPages;
  }
  return tasks;
}

export default function TaskBoardPage() {
  const { workspaceId = "", projectId = "" } = useParams();
  const path = `/workspaces/${workspaceId}/projects/${projectId}`;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("");
  const [assignee, setAssignee] = useState("");
  const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus | null>(null);
  const [dialog, setDialog] = useState<"edit" | "members" | "delete" | null>(null);
  const [dropTarget, setDropTarget] = useState<TaskStatus | null>(null);

  const project = useProject(path);
  const people = useAssignablePeople(path);
  const tasksKey = ["tasks", path];
  const tasks = useQuery({
    queryKey: tasksKey,
    queryFn: () => fetchAllTasks(path),
    // Picks up teammates' changes while the board is open.
    refetchInterval: 15_000,
  });

  usePageTitle(project.data?.name);

  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      api.patch(`${path}/tasks/${id}`, { status }),
    // Show the card in its new column right away; put it back on failure.
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: tasksKey });
      const previous = queryClient.getQueryData<Task[]>(tasksKey);
      queryClient.setQueryData<Task[]>(tasksKey, (current) =>
        current?.map((task) => (task.id === id ? { ...task, status } : task))
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(tasksKey, context?.previous);
      toast(errorMessage(error), "error");
    },
    onSettled: () => void queryClient.invalidateQueries(),
  });

  const deleteProject = useAction(() => api.delete(path), {
    success: "Project deleted",
    inlineError: true,
    onSuccess: () =>
      navigate(`/projects?workspaceId=${workspaceId}`, { replace: true }),
  });

  if (project.isError) {
    return <LoadError error={project.error} onRetry={() => void project.refetch()} />;
  }
  if (project.isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        <LoadingBlocks count={4} className="h-80" />
      </div>
    );
  }

  const canEdit = project.data.role !== "VIEWER";
  const isLead = project.data.role === "LEAD";
  const needle = search.trim().toLowerCase();
  const filtering = Boolean(needle || priority || assignee);

  const visible = (tasks.data ?? []).filter(
    (task) =>
      (!needle ||
        task.title.toLowerCase().includes(needle) ||
        `${project.data.key}-${task.number}`.toLowerCase().includes(needle)) &&
      (!priority || task.priority === priority) &&
      (!assignee ||
        (assignee === "none"
          ? task.assignees.length === 0
          : task.assignees.some(({ user }) => user.id === assignee)))
  );

  function handleDrop(event: DragEvent, status: TaskStatus) {
    event.preventDefault();
    setDropTarget(null);
    const id = event.dataTransfer.getData("text/task-id");
    const task = tasks.data?.find((item) => item.id === id);
    if (task && task.status !== status) move.mutate({ id, status });
  }

  return (
    <div className="mx-auto max-w-[96rem]">
      <Link
        to={`/projects?workspaceId=${workspaceId}`}
        className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        Projects
      </Link>
      <PageHeader title={project.data.name} description={project.data.description}>
        <Button variant="secondary" onClick={() => setDialog("members")}>
          Members
        </Button>
        {isLead && (
          <>
            <Button variant="secondary" onClick={() => setDialog("edit")}>
              Edit
            </Button>
            <Button variant="secondary" onClick={() => setDialog("delete")}>
              Delete
            </Button>
          </>
        )}
        {canEdit && (
          <Button onClick={() => setNewTaskStatus("TODO")}>
            <Plus size={18} aria-hidden />
            New task
          </Button>
        )}
      </PageHeader>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <Search
            size={16}
            aria-hidden
            className="absolute top-1/2 left-3 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="Search tasks"
            placeholder="Search title or id"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="control pl-9"
          />
        </div>
        <select
          aria-label="Filter by priority"
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
          className="control w-auto"
        >
          <option value="">Any priority</option>
          {PRIORITIES.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by assignee"
          value={assignee}
          onChange={(event) => setAssignee(event.target.value)}
          className="control w-auto max-w-48"
        >
          <option value="">Anyone</option>
          <option value="none">Unassigned</option>
          {people.data?.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        {filtering && (
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setPriority("");
              setAssignee("");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {tasks.isError && !tasks.data ? (
        <div className="mt-5">
          <LoadError error={tasks.error} onRetry={() => void tasks.refetch()} />
        </div>
      ) : (
        // On narrow screens the columns scroll sideways inside this strip.
        <div className="-mx-4 mt-5 flex snap-x scroll-px-4 items-start gap-4 overflow-x-auto px-4 pb-4 md:-mx-8 md:scroll-px-8 md:px-8">
          {STATUSES.map(({ value: status, label, dot }) => {
            const columnTasks = visible.filter((task) => task.status === status);
            return (
              <section
                key={status}
                aria-label={label}
                onDragOver={(event) => {
                  if (!canEdit) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDropTarget(status);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                    setDropTarget(null);
                  }
                }}
                onDrop={(event) => handleDrop(event, status)}
                className={`w-[82vw] max-w-80 shrink-0 snap-start rounded-xl bg-sunken p-2 sm:w-72 xl:w-auto xl:max-w-none xl:min-w-0 xl:flex-1 ${
                  dropTarget === status ? "outline-2 outline-brand" : ""
                }`}
              >
                <div className="flex min-h-11 items-center gap-2 pl-2">
                  <span aria-hidden className={`size-2.5 rounded-full ${dot}`} />
                  <h2 className="text-sm font-bold">{label}</h2>
                  <span className="text-sm text-muted tabular-nums">
                    {tasks.data ? columnTasks.length : ""}
                  </span>
                  {canEdit && (
                    <IconButton
                      label={`Add task to ${label}`}
                      className="ml-auto"
                      onClick={() => setNewTaskStatus(status)}
                    >
                      <Plus size={18} />
                    </IconButton>
                  )}
                </div>

                <div className="mt-1 min-h-24 space-y-2">
                  {tasks.isPending && <LoadingBlocks count={2} className="h-28 bg-surface" />}
                  {columnTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      projectKey={project.data.key}
                      href={`${path}/tasks/${task.id}`}
                      canEdit={canEdit}
                      onMove={(next) => move.mutate({ id: task.id, status: next })}
                      onDragEnd={() => setDropTarget(null)}
                    />
                  ))}
                  {tasks.data && columnTasks.length === 0 && (
                    <p className="px-2 py-6 text-center text-sm text-muted">
                      {filtering ? "No matching tasks" : "No tasks"}
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {newTaskStatus && (
        <TaskDialog
          projectPath={path}
          status={newTaskStatus}
          people={people.data ?? []}
          onClose={() => setNewTaskStatus(null)}
        />
      )}
      {dialog === "edit" && (
        <ProjectDialog
          workspaceId={workspaceId}
          project={project.data}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "members" && (
        <ProjectMembersDialog
          workspaceId={workspaceId}
          projectId={projectId}
          canManage={isLead}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={`Delete ${project.data.name}?`}
          description="All of its tasks and comments are deleted for everyone. This can't be undone."
          action="Delete project"
          loading={deleteProject.isPending}
          error={deleteProject.error}
          onConfirm={() => deleteProject.mutate()}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function TaskCard({
  task,
  projectKey,
  href,
  canEdit,
  onMove,
  onDragEnd,
}: {
  task: Task;
  projectKey: string;
  href: string;
  canEdit: boolean;
  onMove: (status: TaskStatus) => void;
  onDragEnd: () => void;
}) {
  const comments = task._count?.comments ?? 0;

  return (
    <article
      draggable={canEdit}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/task-id", task.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={onDragEnd}
      className={`relative rounded-lg border border-line bg-surface p-3.5 transition-colors duration-150 hover:border-control ${canEdit ? "active:cursor-grabbing" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">
          {projectKey}-{task.number}
        </span>
        <PriorityLabel priority={task.priority} />
      </div>

      <h3 className="mt-1.5 text-sm font-semibold break-words">
        {/* The link covers the whole card. */}
        <Link
          to={href}
          draggable={false}
          className="after:absolute after:inset-0 after:rounded-lg"
        >
          {task.title}
        </Link>
      </h3>

      {task.labels.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {task.labels.map(({ label }) => (
            <LabelChip key={label.id} {...label} />
          ))}
        </div>
      )}

      {(task.dueDate || comments > 0) && (
        <div className="mt-2.5 flex items-center gap-3">
          <DueDate task={task} />
          {comments > 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <MessageSquare size={14} aria-hidden />
              {comments}
              <span className="sr-only">comments</span>
            </span>
          )}
        </div>
      )}

      {(canEdit || task.assignees.length > 0) && (
        <div className="mt-2 flex min-h-9 items-center justify-between gap-3">
          {/* Moving without drag and drop: for touch and keyboard users. */}
          {canEdit && (
            <select
              aria-label={`Status of ${task.title}`}
              value={task.status}
              onChange={(event) => onMove(event.target.value as TaskStatus)}
              className="relative -ml-1 min-h-9 rounded-md bg-transparent text-xs font-semibold text-muted hover:text-ink"
            >
              {STATUSES.map(({ value, label }) => (
                <option key={value} value={value} className="bg-surface text-ink">
                  {label}
                </option>
              ))}
            </select>
          )}
          <span className="ml-auto flex -space-x-1">
            {task.assignees.slice(0, 3).map(({ user }) => (
              <span key={user.id} className="rounded-full ring-2 ring-surface">
                <Avatar name={user.name} />
                <span className="sr-only">Assigned to {user.name}</span>
              </span>
            ))}
            {task.assignees.length > 3 && (
              <span className="grid size-8 place-items-center rounded-full bg-sunken text-xs font-bold ring-2 ring-surface">
                +{task.assignees.length - 3}
              </span>
            )}
          </span>
        </div>
      )}
    </article>
  );
}
