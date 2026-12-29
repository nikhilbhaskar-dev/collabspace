
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  MessageSquare,
  History,
  Save,
  Users,
  Tags,
  Plus,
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
      avatarUrl?: string | null;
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

interface WorkspaceMember {
  id: string;
  userId: string;
  role: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string | null;
  };
}

interface TaskLabel {
  id: string;
  name: string;
  color: string;
}

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
  };
}

interface TaskHistory {
  id: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
  changedBy?: {
    id: string;
    name: string;
  };
}

export default function TaskDetailsPage() {
  const { workspaceId = "", projectId = "", taskId = "" } = useParams();
  const queryClient = useQueryClient();

  const basePath = `/workspaces/${workspaceId}/projects/${projectId}`;
  const taskPath = `${basePath}/tasks`;

  // Task form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [status, setStatus] = useState<TaskStatus>("TODO");
  const [dueDate, setDueDate] = useState("");

  // Assignment and label state
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);

  // New label form
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColor, setNewLabelColor] = useState("#6366f1");

  // Comment and feedback state
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");

  // Fetch task details
  const taskQuery = useQuery({
    queryKey: ["task", workspaceId, projectId, taskId],
    queryFn: async () => {
      const response = await api.get(`${taskPath}/${taskId}`);
      return response.data.data.task as Task;
    },
    enabled: Boolean(workspaceId && projectId && taskId),
  });

  const task = taskQuery.data;

  // Initialize form when task loads
  useEffect(() => {
    if (!task) return;

    setTitle(task.title);
    setDescription(task.description ?? "");
    setPriority(task.priority);
    setStatus(task.status);
    setDueDate(
      task.dueDate
        ? new Date(task.dueDate).toISOString().slice(0, 10)
        : ""
    );

    setSelectedUserIds(
      task.assignees.map((assignee) => assignee.user.id)
    );

    setSelectedLabelIds(
      task.labels.map((item) => item.label.id)
    );
  }, [task]);

  // Fetch workspace members
  const membersQuery = useQuery({
    queryKey: ["workspace-members", workspaceId],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${workspaceId}/members`
      );

      return response.data.data.members as WorkspaceMember[];
    },
    enabled: Boolean(workspaceId),
  });

  // Fetch project labels
  const labelsQuery = useQuery({
    queryKey: ["task-labels", workspaceId, projectId],
    queryFn: async () => {
      const response = await api.get(`${taskPath}/labels`);
      return response.data.data.labels as TaskLabel[];
    },
    enabled: Boolean(workspaceId && projectId),
  });

  // Fetch comments
  const commentsQuery = useQuery({
    queryKey: ["comments", taskId],
    queryFn: async () => {
      const response = await api.get(`${taskPath}/${taskId}/comments`);
      return response.data.data.comments as Comment[];
    },
    enabled: Boolean(taskId),
  });

  // Fetch task history
  const historyQuery = useQuery({
    queryKey: ["task-history", taskId],
    queryFn: async () => {
      const response = await api.get(`${taskPath}/${taskId}/history`);
      return response.data.data.history as TaskHistory[];
    },
    enabled: Boolean(taskId),
  });

  // Update task details
  const updateTask = useMutation({
    mutationFn: async () => {
      const response = await api.patch(`${taskPath}/${taskId}`, {
        title,
        description: description.trim() || null,
        priority,
        status,
        dueDate: dueDate
          ? new Date(`${dueDate}T00:00:00`).toISOString()
          : null,
      });

      return response.data.data.task as Task;
    },

    onSuccess: async () => {
      setMessage("Task updated successfully.");

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["task", workspaceId, projectId, taskId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["tasks", workspaceId, projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["task-history", taskId],
        }),
      ]);
    },

    onError: (err: any) => {
      setMessage(
        err.response?.data?.message || "Unable to update task."
      );
    },
  });

  // Assign workspace members
  const assignMembers = useMutation({
    mutationFn: async () => {
      if (selectedUserIds.length === 0) {
        throw new Error(
          "Select at least one member. The current API does not support clearing all assignees."
        );
      }

      const response = await api.put(
        `${taskPath}/${taskId}/assignees`,
        { userIds: selectedUserIds }
      );

      return response.data.data.assignees;
    },

    onSuccess: async () => {
      setMessage("Task assignees updated.");

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["task", workspaceId, projectId, taskId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["tasks", workspaceId, projectId],
        }),
      ]);
    },

    onError: (err: any) => {
      setMessage(
        err.response?.data?.message ||
          err.message ||
          "Unable to update assignees."
      );
    },
  });

  // Create project label
  const createLabel = useMutation({
    mutationFn: async () => {
      const response = await api.post(`${taskPath}/labels`, {
        name: newLabelName.trim(),
        color: newLabelColor,
      });

      return response.data.data.label as TaskLabel;
    },

    onSuccess: async (label) => {
      setNewLabelName("");

      await queryClient.invalidateQueries({
        queryKey: ["task-labels", workspaceId, projectId],
      });

      // Include the new label in the current selection
      setSelectedLabelIds((previous) =>
        previous.includes(label.id) ? previous : [...previous, label.id]
      );

      setMessage("Label created. Save labels to apply it to this task.");
    },

    onError: (err: any) => {
      setMessage(
        err.response?.data?.message || "Unable to create label."
      );
    },
  });

  // Assign labels to task
  const assignLabels = useMutation({
    mutationFn: async () => {
      if (selectedLabelIds.length === 0) {
        throw new Error(
          "Select at least one label. The current API does not support clearing all labels."
        );
      }

      const response = await api.put(
        `${taskPath}/${taskId}/labels`,
        { labelIds: selectedLabelIds }
      );

      return response.data.data.assignments;
    },

    onSuccess: async () => {
      setMessage("Task labels updated.");

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["task", workspaceId, projectId, taskId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["tasks", workspaceId, projectId],
        }),
      ]);
    },

    onError: (err: any) => {
      setMessage(
        err.response?.data?.message ||
          err.message ||
          "Unable to update labels."
      );
    },
  });

  // Create comment
  const createComment = useMutation({
    mutationFn: async () => {
      const response = await api.post(
        `${taskPath}/${taskId}/comments`,
        { content: comment.trim() }
      );

      return response.data.data.comment as Comment;
    },

    onSuccess: async () => {
      setComment("");
      setMessage("Comment added.");

      await queryClient.invalidateQueries({
        queryKey: ["comments", taskId],
      });
    },

    onError: (err: any) => {
      setMessage(
        err.response?.data?.message || "Unable to add comment."
      );
    },
  });

  function toggleUser(userId: string) {
    setSelectedUserIds((previous) =>
      previous.includes(userId)
        ? previous.filter((id) => id !== userId)
        : [...previous, userId]
    );
  }

  function toggleLabel(labelId: string) {
    setSelectedLabelIds((previous) =>
      previous.includes(labelId)
        ? previous.filter((id) => id !== labelId)
        : [...previous, labelId]
    );
  }

  function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    updateTask.mutate();
  }

  function handleComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!comment.trim()) return;

    setMessage("");
    createComment.mutate();
  }

  function handleCreateLabel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newLabelName.trim()) return;

    setMessage("");
    createLabel.mutate();
  }

  if (taskQuery.isLoading) {
    return <p className="text-slate-400">Loading task...</p>;
  }

  if (taskQuery.isError || !task) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6">
        <p className="text-red-400">Unable to load this task.</p>

        <Link
          to={basePath}
          className="mt-3 inline-block text-indigo-300"
        >
          Back to board
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        to={basePath}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft size={16} />
        Back to task board
      </Link>

      <div className="mt-6">
        <p className="text-sm text-indigo-400">
          Task #{task.number}
        </p>

        <h1 className="mt-2 text-3xl font-semibold">
          Task details
        </h1>
      </div>

      {message && (
        <p className="mt-5 rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-3 text-sm text-indigo-300">
          {message}
        </p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Task information */}
          <form
            onSubmit={handleUpdate}
            className="space-y-5 rounded-xl border border-white/10 bg-slate-900 p-6"
          >
            <h2 className="text-lg font-semibold">
              Task information
            </h2>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Title
              </label>
              <input
                required
                minLength={2}
                maxLength={200}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Description
              </label>
              <textarea
                rows={5}
                maxLength={5000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="w-full resize-none rounded-lg border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as TaskStatus)
                  }
                  className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
                >
                  <option value="TODO">To do</option>
                  <option value="IN_PROGRESS">In progress</option>
                  <option value="IN_REVIEW">In review</option>
                  <option value="DONE">Done</option>
                </select>
              </div>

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
            </div>

            <div>
              <label className="mb-2 flex items-center gap-2 text-sm text-slate-300">
                <CalendarDays size={15} />
                Due date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-slate-300 outline-none focus:border-indigo-500 sm:max-w-xs"
              />
            </div>

            <button
              type="submit"
              disabled={updateTask.isPending}
              className="flex items-center gap-2 rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-medium hover:bg-indigo-400 disabled:opacity-60"
            >
              <Save size={16} />
              {updateTask.isPending ? "Saving..." : "Save changes"}
            </button>
          </form>

          {/* Assign workspace members */}
          <section className="rounded-xl border border-white/10 bg-slate-900 p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Users size={18} />
              Assign members
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Select workspace members who should work on this task.
            </p>

            {membersQuery.isLoading && (
              <p className="mt-4 text-sm text-slate-400">
                Loading members...
              </p>
            )}

            {membersQuery.isError && (
              <p className="mt-4 text-sm text-red-400">
                Unable to load workspace members.
              </p>
            )}

            <div className="mt-4 space-y-2">
              {(membersQuery.data ?? []).map((member) => (
                <label
                  key={member.user.id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-slate-950 p-3 hover:border-indigo-500/40"
                >
                  <input
                    type="checkbox"
                    checked={selectedUserIds.includes(member.user.id)}
                    onChange={() => toggleUser(member.user.id)}
                    className="h-4 w-4 accent-indigo-500"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-200">
                      {member.user.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {member.user.email}
                    </p>
                  </div>

                  <span className="text-xs text-slate-500">
                    {member.role}
                  </span>
                </label>
              ))}
            </div>

            <p className="mt-3 text-xs text-slate-500">
              {selectedUserIds.length} member(s) selected
            </p>

            <button
              type="button"
              disabled={
                assignMembers.isPending ||
                membersQuery.isLoading ||
                selectedUserIds.length === 0
              }
              onClick={() => assignMembers.mutate()}
              className="mt-4 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium hover:bg-indigo-400 disabled:opacity-50"
            >
              {assignMembers.isPending
                ? "Saving..."
                : "Save assignments"}
            </button>

            {selectedUserIds.length === 0 && (
              <p className="mt-2 text-xs text-amber-400">
                The current backend requires at least one assignee.
              </p>
            )}
          </section>

          {/* Project labels */}
          <section className="rounded-xl border border-white/10 bg-slate-900 p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Tags size={18} />
              Task labels
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Create project labels and select the ones for this task.
            </p>

            {labelsQuery.isLoading && (
              <p className="mt-4 text-sm text-slate-400">
                Loading labels...
              </p>
            )}

            {labelsQuery.isError && (
              <p className="mt-4 text-sm text-red-400">
                Unable to load labels.
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {(labelsQuery.data ?? []).map((label) => (
                <label
                  key={label.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-slate-950 px-3 py-2"
                >
                  <input
                    type="checkbox"
                    checked={selectedLabelIds.includes(label.id)}
                    onChange={() => toggleLabel(label.id)}
                    className="accent-indigo-500"
                  />

                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: label.color }}
                  />

                  <span className="text-sm text-slate-300">
                    {label.name}
                  </span>
                </label>
              ))}
            </div>

            <button
              type="button"
              disabled={
                assignLabels.isPending ||
                labelsQuery.isLoading ||
                selectedLabelIds.length === 0
              }
              onClick={() => assignLabels.mutate()}
              className="mt-4 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium hover:bg-indigo-400 disabled:opacity-50"
            >
              {assignLabels.isPending ? "Saving..." : "Save labels"}
            </button>

            {selectedLabelIds.length === 0 && (
              <p className="mt-2 text-xs text-amber-400">
                The current backend requires at least one label.
              </p>
            )}

            <div className="my-6 border-t border-white/10" />

            <h3 className="text-sm font-semibold">
              Create a new project label
            </h3>

            <form onSubmit={handleCreateLabel} className="mt-3 space-y-3">
              <input
                required
                minLength={1}
                maxLength={40}
                value={newLabelName}
                onChange={(event) => setNewLabelName(event.target.value)}
                placeholder="Label name, e.g. Frontend"
                className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-indigo-500"
              />

              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={newLabelColor}
                  onChange={(event) => setNewLabelColor(event.target.value)}
                  className="h-10 w-12 cursor-pointer rounded border border-white/10 bg-slate-950"
                />

                <span className="text-xs text-slate-400">
                  Choose label color
                </span>
              </div>

              <button
                type="submit"
                disabled={createLabel.isPending}
                className="flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5 disabled:opacity-50"
              >
                <Plus size={15} />
                {createLabel.isPending ? "Creating..." : "Create label"}
              </button>
            </form>
          </section>

          {/* Comments */}
          <section className="rounded-xl border border-white/10 bg-slate-900 p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <MessageSquare size={18} />
              Comments
            </h2>

            <form
              onSubmit={handleComment}
              className="mt-5"
            >
              <textarea
                required
                maxLength={5000}
                rows={3}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Write a comment..."
                className="w-full resize-none rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-indigo-500"
              />

              <button
                type="submit"
                disabled={createComment.isPending || !comment.trim()}
                className="mt-3 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium hover:bg-indigo-400 disabled:opacity-60"
              >
                {createComment.isPending ? "Posting..." : "Post comment"}
              </button>
            </form>

            <div className="mt-6 space-y-4">
              {commentsQuery.isLoading && (
                <p className="text-sm text-slate-400">
                  Loading comments...
                </p>
              )}

              {commentsQuery.isError && (
                <p className="text-sm text-red-400">
                  Unable to load comments.
                </p>
              )}

              {(commentsQuery.data ?? []).map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-white/10 bg-slate-950 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">
                      {item.user?.name ?? "User"}
                    </span>

                    <span className="text-xs text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                    {item.content}
                  </p>
                </div>
              ))}

              {!commentsQuery.isLoading &&
                !commentsQuery.isError &&
                (commentsQuery.data ?? []).length === 0 && (
                  <p className="text-sm text-slate-500">
                    No comments yet.
                  </p>
                )}
            </div>
          </section>
        </div>

        {/* Activity history */}
        <aside className="h-fit rounded-xl border border-white/10 bg-slate-900 p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <History size={18} />
            Activity history
          </h2>

          <div className="mt-5 space-y-5">
            {historyQuery.isLoading && (
              <p className="text-sm text-slate-400">
                Loading activity...
              </p>
            )}

            {historyQuery.isError && (
              <p className="text-sm text-red-400">
                Unable to load activity.
              </p>
            )}

            {(historyQuery.data ?? []).map((item) => (
              <div
                key={item.id}
                className="border-l border-white/10 pl-4"
              >
                <p className="text-sm text-slate-300">
                  {item.changedBy?.name ?? "A user"} changed{" "}
                  <span className="font-medium text-indigo-300">
                    {item.field}
                  </span>
                </p>

                <p className="mt-1 break-words text-xs text-slate-500">
                  {item.oldValue ?? "Empty"} → {item.newValue ?? "Empty"}
                </p>

                <p className="mt-2 text-[11px] text-slate-600">
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </div>
            ))}

            {!historyQuery.isLoading &&
              !historyQuery.isError &&
              (historyQuery.data ?? []).length === 0 && (
                <p className="text-sm text-slate-500">
                  No activity recorded yet.
                </p>
              )}
          </div>
        </aside>
      </div>
    </div>
  );
}
