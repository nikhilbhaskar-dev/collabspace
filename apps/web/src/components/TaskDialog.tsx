import { useState, type FormEvent } from "react";

import { api } from "../api/client";
import { dueDateToIso, PRIORITIES } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { Person, TaskPriority, TaskStatus } from "../lib/types";
import { Button, Field, FormError, Modal } from "./ui";

export default function TaskDialog({
  projectPath,
  status,
  people,
  onClose,
}: {
  projectPath: string;
  status: TaskStatus;
  people: Person[];
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [assigneeId, setAssigneeId] = useState("");

  const create = useAction(
    () =>
      api.post(`${projectPath}/tasks`, {
        title,
        description: description.trim() || null,
        status,
        priority,
        dueDate: dueDateToIso(dueDate),
        assigneeIds: assigneeId ? [assigneeId] : [],
      }),
    { success: "Task created", inlineError: true, onSuccess: onClose }
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <Modal title="New task" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Title">
          {(field) => (
            <input
              {...field}
              data-autofocus
              required
              minLength={2}
              maxLength={200}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="control"
            />
          )}
        </Field>
        <Field label="Description (optional)">
          {(field) => (
            <textarea
              {...field}
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="control"
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority">
            {(field) => (
              <select
                {...field}
                value={priority}
                onChange={(event) => setPriority(event.target.value as TaskPriority)}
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
          <Field label="Due date (optional)">
            {(field) => (
              <input
                {...field}
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="control"
              />
            )}
          </Field>
        </div>
        <Field label="Assignee">
          {(field) => (
            <select
              {...field}
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
              className="control"
            >
              <option value="">Unassigned</option>
              {people.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <FormError error={create.error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            Create task
          </Button>
        </div>
      </form>
    </Modal>
  );
}
