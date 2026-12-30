import { useState, type FormEvent } from "react";

import { api } from "../api/client";
import { useAction } from "../lib/hooks";
import type { Workspace } from "../lib/types";
import { Button, Field, FormError, Modal } from "./ui";

/** Creates a workspace, or edits the one passed in. */
export default function WorkspaceDialog({
  workspace,
  onClose,
  onSaved,
}: {
  workspace?: Workspace;
  onClose: () => void;
  onSaved?: (workspace: Workspace) => void;
}) {
  const [name, setName] = useState(workspace?.name ?? "");
  const [description, setDescription] = useState(workspace?.description ?? "");

  const save = useAction(
    async () => {
      const body = { name, description: description.trim() || null };
      const response = workspace
        ? await api.patch(`/workspaces/${workspace.id}`, body)
        : await api.post("/workspaces", body);
      return response.data.data.workspace as Workspace;
    },
    {
      success: workspace ? "Workspace saved" : "Workspace created",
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
    <Modal title={workspace ? "Edit workspace" : "New workspace"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Name">
          {(field) => (
            <input
              {...field}
              data-autofocus
              required
              minLength={2}
              maxLength={80}
              placeholder="Engineering team"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="control"
            />
          )}
        </Field>
        <Field label="Description (optional)">
          {(field) => (
            <textarea
              {...field}
              rows={3}
              maxLength={500}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="control"
            />
          )}
        </Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {workspace ? "Save changes" : "Create workspace"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
