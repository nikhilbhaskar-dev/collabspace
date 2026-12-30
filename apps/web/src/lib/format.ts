import type { HistoryItem, TaskPriority, TaskStatus } from "./types";

export const STATUSES: { value: TaskStatus; label: string; dot: string }[] = [
  { value: "TODO", label: "To do", dot: "bg-todo" },
  { value: "IN_PROGRESS", label: "In progress", dot: "bg-progress" },
  { value: "IN_REVIEW", label: "In review", dot: "bg-review" },
  { value: "DONE", label: "Done", dot: "bg-done" },
];

export const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

export const PROJECT_COLORS = [
  { value: "#0f766e", name: "Teal" },
  { value: "#1d4ed8", name: "Blue" },
  { value: "#6d28d9", name: "Violet" },
  { value: "#be123c", name: "Rose" },
  { value: "#b45309", name: "Amber" },
  { value: "#475569", name: "Slate" },
];

export const titleCase = (value: string) =>
  value.charAt(0) + value.slice(1).toLowerCase();

const pad = (value: number) => String(value).padStart(2, "0");

const localKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// A due date is a calendar day, not a moment. It is stored as midnight UTC
// and read back as the same day in every time zone. Older tasks were saved
// as midnight in the author's own zone, so those are read as local dates.
export function dueDateKey(iso: string) {
  const date = new Date(iso);
  const text = date.toISOString();
  return text.endsWith("T00:00:00.000Z") ? text.slice(0, 10) : localKey(date);
}

export const dueDateToIso = (key: string) => (key ? `${key}T00:00:00.000Z` : null);

export function formatDueDate(iso: string) {
  const key = dueDateKey(iso);
  const today = new Date();
  const tomorrow = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 1
  );
  if (key === localKey(today)) return "Today";
  if (key === localKey(tomorrow)) return "Tomorrow";

  const date = new Date(`${key}T00:00:00Z`);
  return date.toLocaleDateString(undefined, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(date.getUTCFullYear() === today.getFullYear()
      ? {}
      : { year: "numeric" }),
  });
}

export function isOverdue(task: { dueDate: string | null; status: TaskStatus }) {
  return (
    task.dueDate !== null &&
    task.status !== "DONE" &&
    dueDateKey(task.dueDate) < localKey(new Date())
  );
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

export function timeAgo(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  if (seconds > -60) return "just now";
  if (seconds > -3600) return relative.format(Math.round(seconds / 60), "minute");
  if (seconds > -86400) return relative.format(Math.round(seconds / 3600), "hour");
  if (seconds > -604800) return relative.format(Math.round(seconds / 86400), "day");
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const statusLabel = (value: string | null) =>
  STATUSES.find((status) => status.value === value)?.label ?? value;

/** Finishes the sentence "<name> …". */
export function describeChange(item: HistoryItem) {
  switch (item.field) {
    case "created":
      return "created this task";
    case "status":
      return `moved it from ${statusLabel(item.oldValue)} to ${statusLabel(item.newValue)}`;
    case "priority":
      return `set priority to ${titleCase(item.newValue ?? "")}`;
    case "title":
      return `renamed it to “${item.newValue}”`;
    case "description":
      return item.newValue ? "updated the description" : "cleared the description";
    case "dueDate":
      return item.newValue
        ? `set the due date to ${formatDueDate(item.newValue)}`
        : "removed the due date";
    case "assignees":
      return item.newValue ? `assigned it to ${item.newValue}` : "removed all assignees";
    default:
      return `changed ${item.field}`;
  }
}
