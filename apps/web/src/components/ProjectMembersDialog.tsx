import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";

import { api, get } from "../api/client";
import { titleCase } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { ProjectMember, WorkspaceMember } from "../lib/types";
import { Avatar, Button, FormError, IconButton, LoadingBlocks, Modal } from "./ui";

export default function ProjectMembersDialog({
  workspaceId,
  projectId,
  canManage,
  onClose,
}: {
  workspaceId: string;
  projectId: string;
  canManage: boolean;
  onClose: () => void;
}) {
  const path = `/workspaces/${workspaceId}/projects/${projectId}/members`;
  const [userId, setUserId] = useState("");

  const members = useQuery({
    queryKey: ["project-members", projectId],
    queryFn: async () => (await get<{ members: ProjectMember[] }>(path)).members,
  });
  const workspaceMembers = useQuery({
    queryKey: ["workspace-members", `/workspaces/${workspaceId}`],
    queryFn: async () =>
      (await get<{ members: WorkspaceMember[] }>(`/workspaces/${workspaceId}/members`))
        .members,
    enabled: canManage,
  });

  const inline = { inlineError: true };
  const add = useAction(() => api.post(path, { userId }), {
    ...inline,
    onSuccess: () => setUserId(""),
  });
  const update = useAction(
    (change: { id: string; role: string }) =>
      api.patch(`${path}/${change.id}`, { role: change.role }),
    inline
  );
  const remove = useAction((id: string) => api.delete(`${path}/${id}`), inline);

  const joined = new Set(members.data?.map((member) => member.userId));
  const candidates = (workspaceMembers.data ?? []).filter(
    (member) => !joined.has(member.userId)
  );

  return (
    <Modal
      title="Project members"
      description="Workspace owners and admins can always open every project."
      onClose={onClose}
    >
      <div className="space-y-4">
        {canManage && candidates.length > 0 && (
          <div className="flex gap-2">
            <select
              aria-label="Person to add"
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
              className="control"
            >
              <option value="">Choose someone to add</option>
              {candidates.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.user.name} ({member.user.email})
                </option>
              ))}
            </select>
            <Button
              disabled={!userId}
              loading={add.isPending}
              onClick={() => add.mutate()}
            >
              Add
            </Button>
          </div>
        )}

        <FormError
          error={members.error ?? workspaceMembers.error ?? add.error ?? update.error ?? remove.error}
        />

        {members.isPending && <LoadingBlocks count={2} className="mb-2 h-12" />}
        <ul className="divide-y divide-line">
          {members.data?.map((member) => (
            <li key={member.id} className="flex items-center gap-3 py-2.5">
              <Avatar name={member.user.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{member.user.name}</p>
                <p className="truncate text-xs text-muted">{member.user.email}</p>
              </div>
              {canManage && member.role !== "LEAD" ? (
                <>
                  <select
                    aria-label={`Role of ${member.user.name}`}
                    value={member.role}
                    disabled={update.isPending}
                    onChange={(event) =>
                      update.mutate({ id: member.id, role: event.target.value })
                    }
                    className="control w-28"
                  >
                    <option value="MEMBER">Member</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <IconButton
                    label={`Remove ${member.user.name}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(member.id)}
                  >
                    <X size={18} />
                  </IconButton>
                </>
              ) : (
                <span className="text-sm text-muted">{titleCase(member.role)}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
