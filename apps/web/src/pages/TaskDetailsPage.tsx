import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { api, get } from "../api/client";
import Comments from "../components/Comments";
import {
  Avatar,
  Button,
  ConfirmDialog,
  Field,
  FormError,
  LoadError,
  LoadingBlocks,
  Panel,
} from "../components/ui";
import {
  describeChange,
  dueDateKey,
  dueDateToIso,
  isOverdue,
  PRIORITIES,
  STATUSES,
  timeAgo,
} from "../lib/format";
import { useAction, usePageTitle } from "../lib/hooks";
import { useAssignablePeople, useProject } from "../lib/project";
import type { HistoryItem, Label, Person, Task } from "../lib/types";

export default function TaskDetailsPage() {
  const { workspaceId = "", projectId = "", taskId = "" } = useParams();
  const navigate = useNavigate();
  const projectPath = `/workspaces/${workspaceId}/projects/${projectId}`;
  const path = `${projectPath}/tasks/${taskId}`;
  const [deleting, setDeleting] = useState(false);

  const project = useProject(projectPath);
  const taskQuery = useQuery({
    queryKey: ["task", path],
    queryFn: async () => (await get<{ task: Task }>(path)).task,
  });

  const remove = useAction(() => api.delete(path), {
    success: "Task deleted",
    inlineError: true,
    onSuccess: () => navigate(projectPath, { replace: true }),
  });

  usePageTitle(taskQuery.data?.title);

  const failed = taskQuery.isError ? taskQuery : project.isError ? project : null;
  if (failed) {
    return <LoadError error={failed.error} onRetry={() => void failed.refetch()} />;
  }
  if (!taskQuery.data || !project.data) {
    return (
      <div className="mx-auto max-w-6xl space-y-5">
        <LoadingBlocks count={2} className="h-56" />
      </div>
    );
  }

  const task = taskQuery.data;
  const canEdit = project.data.role !== "VIEWER";
  const isLead = project.data.role === "LEAD";

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-3 flex items-center justify-between gap-4">
        <Link
          to={projectPath}
          className="inline-flex min-h-11 min-w-0 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden className="shrink-0" />
          <span className="truncate">{project.data.name}</span>
        </Link>
        {isLead && (
          <Button variant="ghost" onClick={() => setDeleting(true)}>
            Delete task
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <Panel>
            <p className="mb-2 text-sm font-medium text-muted">
              {project.data.key}-{task.number}
              {task.createdBy && ` · created by ${task.createdBy.name}`}
            </p>
            {canEdit ? (
              // Keyed by task only: background refreshes must never
              // overwrite what the user is typing.
              <TextForm key={task.id} task={task} path={path} />
            ) : (
              <>
                <h1 className="text-2xl font-bold break-words">{task.title}</h1>
                <p className="mt-3 leading-7 break-words whitespace-pre-wrap">
                  {task.description || "No description."}
                </p>
              </>
            )}
          </Panel>
          <Comments taskPath={path} canComment={canEdit} />
        </div>

        <div className="min-w-0 space-y-5">
          <Properties task={task} path={path} canEdit={canEdit} />
          <People task={task} path={path} projectPath={projectPath} canEdit={canEdit} />
          <Labels
            task={task}
            path={path}
            projectPath={projectPath}
            canEdit={canEdit}
            canCreate={isLead}
          />
          <History path={path} />
        </div>
      </div>

      {deleting && (
        <ConfirmDialog
          title="Delete this task?"
          description="Its comments and history are deleted too. This can't be undone."
          action="Delete task"
          loading={remove.isPending}
          error={remove.error}
          onConfirm={() => remove.mutate()}
          onClose={() => setDeleting(false)}
        />
      )}
    </div>
  );
}

function TextForm({ task, path }: { task: Task; path: string }) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");

  const save = useAction(
    () => api.patch(path, { title, description: description.trim() || null }),
    { success: "Task saved", inlineError: true }
  );

  const dirty =
    title.trim() !== task.title ||
    description.trim() !== (task.description ?? "").trim();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h1 className="sr-only">{task.title}</h1>
      <Field label="Title">
        {(field) => (
          <input
            {...field}
            required
            minLength={2}
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="control font-semibold"
          />
        )}
      </Field>
      <Field label="Description">
        {(field) => (
          <textarea
            {...field}
            rows={6}
            maxLength={5000}
            placeholder="Add details, links or acceptance criteria"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="control leading-6"
          />
        )}
      </Field>
      <FormError error={save.error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={!dirty} loading={save.isPending}>
          Save changes
        </Button>
        {dirty && (
          <Button
            variant="ghost"
            onClick={() => {
              setTitle(task.title);
              setDescription(task.description ?? "");
            }}
          >
            Discard
          </Button>
        )}
      </div>
    </form>
  );
}

// Status, priority and due date save as soon as they change.
function Properties({
  task,
  path,
  canEdit,
}: {
  task: Task;
  path: string;
  canEdit: boolean;
}) {
  const update = useAction((change: Partial<Task>) => api.patch(path, change), {
    success: "Task updated",
  });
  const disabled = !canEdit || update.isPending;
  const savedDate = task.dueDate ? dueDateKey(task.dueDate) : "";

  return (
    <Panel title="Details">
      <div className="space-y-4">
        <Field label="Status">
          {(field) => (
            <select
              {...field}
              value={task.status}
              disabled={disabled}
              onChange={(event) =>
                update.mutate({ status: event.target.value as Task["status"] })
              }
              className="control"
            >
              {STATUSES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Priority">
          {(field) => (
            <select
              {...field}
              value={task.priority}
              disabled={disabled}
              onChange={(event) =>
                update.mutate({ priority: event.target.value as Task["priority"] })
              }
              className="control"
            >
              {PRIORITIES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Due date" hint={isOverdue(task) ? "This task is overdue." : undefined}>
          {(field) => (
            <input
              // Saved on blur, since typing a date passes through
              // incomplete values. The key picks up outside changes.
              key={savedDate}
              {...field}
              type="date"
              defaultValue={savedDate}
              disabled={disabled}
              onBlur={(event) => {
                const { value, validity } = event.target;
                if (!validity.badInput && value !== savedDate) {
                  update.mutate({ dueDate: dueDateToIso(value) });
                }
              }}
              className="control"
            />
          )}
        </Field>
      </div>
    </Panel>
  );
}

function People({
  task,
  path,
  projectPath,
  canEdit,
}: {
  task: Task;
  path: string;
  projectPath: string;
  canEdit: boolean;
}) {
  const people = useAssignablePeople(projectPath);
  const assigned = task.assignees.map(({ user }) => user);
  const available = (people.data ?? []).filter(
    ({ id }) => !assigned.some((user) => user.id === id)
  );

  const assign = useAction(
    (users: Person[]) =>
      api.put(`${path}/assignees`, { userIds: users.map(({ id }) => id) }),
    { success: "Assignees updated" }
  );

  return (
    <Panel title="Assignees">
      {assigned.length === 0 && <p className="text-sm text-muted">Nobody yet.</p>}
      <ul className="space-y-1">
        {assigned.map((user) => (
          <li key={user.id} className="flex min-h-11 items-center gap-3">
            <Avatar name={user.name} />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{user.name}</span>
            {canEdit && (
              <Button
                variant="ghost"
                aria-label={`Unassign ${user.name}`}
                disabled={assign.isPending}
                onClick={() => assign.mutate(assigned.filter(({ id }) => id !== user.id))}
              >
                Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && available.length > 0 && (
        <select
          aria-label="Assign someone"
          value=""
          disabled={assign.isPending}
          onChange={(event) => {
            const person = available.find(({ id }) => id === event.target.value);
            if (person) assign.mutate([...assigned, person]);
          }}
          className="control mt-3"
        >
          <option value="">Assign someone…</option>
          {available.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      )}
    </Panel>
  );
}

function Labels({
  task,
  path,
  projectPath,
  canEdit,
  canCreate,
}: {
  task: Task;
  path: string;
  projectPath: string;
  canEdit: boolean;
  canCreate: boolean;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#0f766e");

  const labels = useQuery({
    queryKey: ["labels", projectPath],
    queryFn: async () =>
      (await get<{ labels: Label[] }>(`${projectPath}/tasks/labels`)).labels,
  });

  const selected = task.labels.map(({ label }) => label.id);

  const assign = useAction((labelIds: string[]) =>
    api.put(`${path}/labels`, { labelIds })
  );

  const create = useAction(
    async () => {
      const response = await api.post(`${projectPath}/tasks/labels`, { name, color });
      const label = response.data.data.label as Label;
      await api.put(`${path}/labels`, { labelIds: [...selected, label.id] });
    },
    { success: "Label added", inlineError: true, onSuccess: () => setName("") }
  );

  function handleCreate(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <Panel title="Labels">
      <FormError error={labels.error} />
      {labels.data?.length === 0 && (
        <p className="text-sm text-muted">This project has no labels yet.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {labels.data?.map((label) => {
          const active = selected.includes(label.id);
          return (
            <button
              key={label.id}
              type="button"
              aria-pressed={active}
              disabled={!canEdit || assign.isPending}
              onClick={() =>
                assign.mutate(
                  active
                    ? selected.filter((id) => id !== label.id)
                    : [...selected, label.id]
                )
              }
              className={`inline-flex min-h-9 max-w-full items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors duration-150 ${
                active
                  ? "border-brand bg-brand-soft text-brand-ink"
                  : "border-line text-muted enabled:hover:border-control enabled:hover:text-ink"
              }`}
            >
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: label.color }}
              />
              <span className="truncate">{label.name}</span>
            </button>
          );
        })}
      </div>

      {canCreate && (
        <details className="mt-4">
          <summary className="min-h-8 text-sm font-semibold text-brand-ink">
            New label
          </summary>
          <form onSubmit={handleCreate} className="mt-2 space-y-3">
            <div className="flex gap-2">
              <input
                type="color"
                aria-label="Label color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="control w-12 shrink-0 cursor-pointer p-1"
              />
              <input
                aria-label="Label name"
                placeholder="Label name"
                required
                maxLength={40}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="control"
              />
              <Button type="submit" variant="secondary" loading={create.isPending}>
                Add
              </Button>
            </div>
            <FormError error={create.error} />
          </form>
        </details>
      )}
    </Panel>
  );
}

function History({ path }: { path: string }) {
  const [expanded, setExpanded] = useState(false);
  const history = useQuery({
    queryKey: ["history", path],
    queryFn: async () => (await get<{ history: HistoryItem[] }>(`${path}/history`)).history,
  });
  const items = history.data ?? [];

  return (
    <Panel title="History">
      <FormError error={history.error} />
      <ol className="space-y-4">
        {(expanded ? items : items.slice(0, 5)).map((item) => (
          <li key={item.id} className="text-sm">
            <p className="break-words">
              <span className="font-semibold">{item.changedBy.name}</span>{" "}
              {describeChange(item)}
            </p>
            <time
              dateTime={item.createdAt}
              title={new Date(item.createdAt).toLocaleString()}
              className="text-xs text-muted"
            >
              {timeAgo(item.createdAt)}
            </time>
          </li>
        ))}
      </ol>
      {items.length > 5 && (
        <Button variant="ghost" className="mt-3 -ml-4" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show less" : `Show all ${items.length}`}
        </Button>
      )}
    </Panel>
  );
}
