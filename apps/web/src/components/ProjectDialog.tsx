import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";

import { api } from "../api/client";
import { PROJECT_COLORS } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { Project } from "../lib/types";
import { Button, Field, FormError, Modal } from "./ui";

/** Creates a project, or edits the one passed in. */
export default function ProjectDialog({
  workspaceId,
  project,
  onClose,
  onSaved,
}: {
  workspaceId: string;
  project?: Project;
  onClose: () => void;
  onSaved?: (project: Project) => void;
}) {
  const [name, setName] = useState(project?.name ?? "");
  const [key, setKey] = useState(project?.key ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState(project?.color ?? PROJECT_COLORS[0]!.value);

  const save = useAction(
    async () => {
      const path = `/workspaces/${workspaceId}/projects`;
      const body = {
        name,
        description: description.trim() || null,
        color,
        ...(key ? { key } : {}),
      };
      const response = project
        ? await api.patch(`${path}/${project.id}`, body)
        : await api.post(path, body);
      return response.data.data.project as Project;
    },
    {
      success: project ? "Project saved" : "Project created",
      inlineError: true,
      onSuccess: (saved) => {
        onClose();
        onSaved?.(saved);
      },
    }
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Modal title={project ? "Edit project" : "New project"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Name">
          {(field) => (
            <input
              {...field}
              data-autofocus
              required
              minLength={2}
              maxLength={100}
              placeholder="Website redesign"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="control"
            />
          )}
        </Field>
        <Field
          label={project ? "Key" : "Key (optional)"}
          hint="Letters and numbers that prefix task ids, as in WEB-12."
        >
          {(field) => (
            <input
              {...field}
              required={Boolean(project)}
              minLength={2}
              maxLength={12}
              pattern="[A-Za-z0-9]+"
              placeholder="WEB"
              value={key}
              onChange={(event) => setKey(event.target.value.toUpperCase())}
              className="control"
            />
          )}
        </Field>
        <Field label="Description (optional)">
          {(field) => (
            <textarea
              {...field}
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="control"
            />
          )}
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Color</legend>
          <div className="flex flex-wrap gap-2">
            {PROJECT_COLORS.map((option) => (
              <label
                key={option.value}
                title={option.name}
                style={{ backgroundColor: option.value }}
                className="grid size-11 cursor-pointer place-items-center rounded-lg text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  name="color"
                  aria-label={option.name}
                  checked={color === option.value}
                  onChange={() => setColor(option.value)}
                  className="sr-only"
                />
                {color === option.value && <Check size={18} aria-hidden />}
              </label>
            ))}
          </div>
        </fieldset>
        <FormError error={save.error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {project ? "Save changes" : "Create project"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
