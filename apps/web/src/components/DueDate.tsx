import { CalendarDays } from "lucide-react";

import { formatDueDate, isOverdue } from "../lib/format";
import type { TaskStatus } from "../lib/types";

export default function DueDate({
  task,
}: {
  task: { dueDate: string | null; status: TaskStatus };
}) {
  if (!task.dueDate) return null;
  const overdue = isOverdue(task);
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${overdue ? "text-danger-ink" : "text-muted"}`}
    >
      <CalendarDays size={14} aria-hidden />
      {overdue && "Overdue, "}
      {formatDueDate(task.dueDate)}
    </span>
  );
}
