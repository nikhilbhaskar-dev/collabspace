import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Copy, Trash2 } from "lucide-react";

import { api, get } from "../api/client";
import {
  Avatar,
  Button,
  buttonClass,
  ConfirmDialog,
  Field,
  FormError,
  IconButton,
  LoadError,
  LoadingBlocks,
  PageHeader,
  Panel,
} from "../components/ui";
import WorkspaceDialog from "../components/WorkspaceDialog";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { titleCase } from "../lib/format";
import { useAction, usePageTitle } from "../lib/hooks";
import type {
  Invitation,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "../lib/types";

export default function WorkspacePage() {
  const { workspaceId = "" } = useParams();
  const navigate = useNavigate();
  const path = `/workspaces/${workspaceId}`;

  const [editing, setEditing] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const query = useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: async () => (await get<{ workspace: Workspace }>(path)).workspace,
  });

  const isOwner = query.data?.role === "OWNER";
  const canManage = isOwner || query.data?.role === "ADMIN";

  // The owner deletes the workspace, everyone else leaves it.
  const leave = useAction(
    () => (isOwner ? api.delete(path) : api.post(`${path}/leave`)),
    {
      success: isOwner ? "Workspace deleted" : "You left the workspace",
      inlineError: true,
      onSuccess: () => navigate("/workspaces", { replace: true }),
    }
  );

  usePageTitle(query.data?.name);

  if (query.isPending) return <LoadingBlocks count={2} className="mb-5 h-48" />;
  if (query.isError) {
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }

  const workspace = query.data;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/workspaces"
        className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        Workspaces
      </Link>
      <PageHeader title={workspace.name} description={workspace.description}>
        {canManage && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit
          </Button>
        )}
        <Link to={`/projects?workspaceId=${workspaceId}`} className={buttonClass()}>
          View projects
        </Link>
      </PageHeader>

      <div className="mt-6 space-y-5">
        <Members path={path} role={workspace.role} />
        {canManage && <Invitations path={path} role={workspace.role} />}
        <Panel title={isOwner ? "Delete workspace" : "Leave workspace"}>
          <p className="text-sm text-muted">
            {isOwner
              ? "Permanently removes every project, task and comment in this workspace."
              : "You lose access to its projects, and your tasks become unassigned."}
          </p>
          <Button variant="danger" className="mt-4" onClick={() => setLeaving(true)}>
            {isOwner ? "Delete workspace" : "Leave workspace"}
          </Button>
        </Panel>
      </div>

      {editing && (
        <WorkspaceDialog workspace={workspace} onClose={() => setEditing(false)} />
      )}
      {leaving && (
        <ConfirmDialog
          title={isOwner ? `Delete ${workspace.name}?` : `Leave ${workspace.name}?`}
          description={
            isOwner
              ? "All of its projects, tasks and comments are deleted for everyone. This can't be undone."
              : "You'll need a new invitation to come back."
          }
          action={isOwner ? "Delete workspace" : "Leave workspace"}
          loading={leave.isPending}
          error={leave.error}
          onConfirm={() => leave.mutate()}
          onClose={() => setLeaving(false)}
        />
      )}
    </div>
  );
}

function RoleOptions({ actorRole }: { actorRole: WorkspaceRole }) {
  return (
    <>
      {actorRole === "OWNER" && <option value="ADMIN">Admin</option>}
      <option value="MEMBER">Member</option>
      <option value="VIEWER">Viewer</option>
    </>
  );
}

function Members({ path, role }: { path: string; role: WorkspaceRole }) {
  const { user } = useAuth();
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);

  const members = useQuery({
    queryKey: ["workspace-members", path],
    queryFn: async () =>
      (await get<{ members: WorkspaceMember[] }>(`${path}/members`)).members,
  });

  const updateRole = useAction(
    (change: { id: string; role: string }) =>
      api.patch(`${path}/members/${change.id}/role`, { role: change.role }),
    { success: "Role updated" }
  );

  const remove = useAction(
    (id: string) => api.delete(`${path}/members/${id}`),
    { success: "Member removed", inlineError: true, onSuccess: () => setRemoving(null) }
  );

  // Same rules as the API: nobody edits the owner or themselves, and
  // admins cannot act on other admins.
  const canEdit = (member: WorkspaceMember) =>
    member.role !== "OWNER" &&
    member.userId !== user!.id &&
    (role === "OWNER" || (role === "ADMIN" && member.role !== "ADMIN"));

  return (
    <Panel title="Members">
      {members.isPending ? (
        <LoadingBlocks count={2} className="mb-2 h-14" />
      ) : members.isError ? (
        <LoadError error={members.error} onRetry={() => void members.refetch()} />
      ) : (
        <ul className="divide-y divide-line">
          {members.data.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Avatar name={member.user.name} />
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-sm font-semibold">
                  {member.user.name}
                  {member.userId === user!.id && (
                    <span className="font-normal text-muted"> (you)</span>
                  )}
                </p>
                <p className="truncate text-xs text-muted">{member.user.email}</p>
              </div>
              {canEdit(member) ? (
                <div className="flex items-center gap-1">
                  <select
                    aria-label={`Role of ${member.user.name}`}
                    value={member.role}
                    disabled={updateRole.isPending}
                    onChange={(event) =>
                      updateRole.mutate({ id: member.id, role: event.target.value })
                    }
                    className="control w-32"
                  >
                    <RoleOptions actorRole={role} />
                  </select>
                  <IconButton
                    label={`Remove ${member.user.name}`}
                    onClick={() => setRemoving(member)}
                  >
                    <Trash2 size={18} />
                  </IconButton>
                </div>
              ) : (
                <span className="text-sm text-muted">{titleCase(member.role)}</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.user.name}?`}
          description="They lose access to every project here, and their tasks become unassigned."
          action="Remove member"
          loading={remove.isPending}
          error={remove.error}
          onConfirm={() => remove.mutate(removing.id)}
          onClose={() => {
            remove.reset();
            setRemoving(null);
          }}
        />
      )}
    </Panel>
  );
}

function Invitations({ path, role }: { path: string; role: WorkspaceRole }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [invite, setInvite] = useState<{ email: string; link: string } | null>(null);

  const pending = useQuery({
    queryKey: ["invitations", path],
    queryFn: async () =>
      (await get<{ invitations: Invitation[] }>(`${path}/invitations`)).invitations,
  });

  const create = useAction(
    async () => {
      const response = await api.post(`${path}/invitations`, { email, role: inviteRole });
      return response.data.data as { invitation: Invitation; token: string };
    },
    {
      inlineError: true,
      onSuccess: ({ invitation, token }) => {
        setInvite({
          email: invitation.email,
          link: `${window.location.origin}/invitations/accept?token=${token}`,
        });
        setEmail("");
      },
    }
  );

  const revoke = useAction(
    (id: string) => api.delete(`${path}/invitations/${id}`),
    { success: "Invitation revoked", onSuccess: () => setInvite(null) }
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setInvite(null);
    create.mutate();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(invite!.link);
      toast("Link copied");
    } catch {
      toast("Couldn't copy. Select the link and copy it yourself.", "error");
    }
  }

  return (
    <Panel title="Invite people">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_8rem_auto]">
          <Field label="Email">
            {(field) => (
              <input
                {...field}
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="control"
              />
            )}
          </Field>
          <Field label="Role">
            {(field) => (
              <select
                {...field}
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value)}
                className="control"
              >
                <RoleOptions actorRole={role} />
              </select>
            )}
          </Field>
          <Button type="submit" loading={create.isPending}>
            Create invite link
          </Button>
        </div>
        <FormError error={create.error} />
      </form>

      {invite && (
        <div role="status" className="mt-4 rounded-lg bg-brand-soft p-4">
          <p className="text-sm">
            <span className="font-semibold">Send this link to {invite.email}.</span>{" "}
            It's shown only once and works for 7 days.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              readOnly
              aria-label="Invitation link"
              value={invite.link}
              onFocus={(event) => event.target.select()}
              className="control"
            />
            <Button variant="secondary" onClick={() => void copyLink()}>
              <Copy size={16} aria-hidden />
              Copy
            </Button>
          </div>
        </div>
      )}

      {pending.isError && (
        <div className="mt-5">
          <FormError error={pending.error} />
        </div>
      )}

      {pending.data && pending.data.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-bold">Waiting for a reply</h3>
          <ul className="mt-1 divide-y divide-line">
            {pending.data.map((invitation) => (
              <li key={invitation.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{invitation.email}</p>
                  <p className="text-xs text-muted">
                    {titleCase(invitation.role)} · expires{" "}
                    {new Date(invitation.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  aria-label={`Revoke invitation for ${invitation.email}`}
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(invitation.id)}
                >
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
