
import { useState, type FormEvent } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  FolderKanban,
  ArrowRight,
  Users,
  X,
  Mail,
  Copy,
  Trash2,
  UserCog,
} from "lucide-react";

import { api } from "../api/client";

interface Workspace {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  _count?: {
    members: number;
    projects: number;
  };
}

interface WorkspaceMember {
  id: string;
  userId: string;
  role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string | null;
  };
}

interface Invitation {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

type MemberRole = "ADMIN" | "MEMBER" | "VIEWER";

const roles: MemberRole[] = ["ADMIN", "MEMBER", "VIEWER"];

export default function WorkspacesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Workspace creation
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  // Workspace management
  const [selectedWorkspace, setSelectedWorkspace] =
    useState<Workspace | null>(null);

  // Invitation form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] =
    useState<MemberRole>("MEMBER");

  // Invitations created during this page session
  const [createdInvitations, setCreatedInvitations] =
    useState<Invitation[]>([]);

  const [invitationToken, setInvitationToken] = useState("");

  const {
    data: workspaces = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const response = await api.get("/workspaces");
      return response.data.data.workspaces as Workspace[];
    },
  });

  // Fetch members of the selected workspace
  const membersQuery = useQuery({
    queryKey: ["workspace-members", selectedWorkspace?.id],
    queryFn: async () => {
      const response = await api.get(
        `/workspaces/${selectedWorkspace!.id}/members`
      );

      return response.data.data.members as WorkspaceMember[];
    },
    enabled: Boolean(selectedWorkspace),
  });

  // Create workspace
  const createWorkspace = useMutation({
    mutationFn: async () => {
      const response = await api.post("/workspaces", {
        name,
        description: description.trim() || null,
      });

      return response.data.data.workspace as Workspace;
    },
    onSuccess: (workspace) => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });

      setName("");
      setDescription("");
      setShowForm(false);
      setError("");

      navigate(`/projects?workspaceId=${workspace.id}`);
    },
    onError: (err: any) => {
      setError(
        err.response?.data?.message ?? "Unable to create workspace"
      );
    },
  });

  // Invite a member
  const inviteMember = useMutation({
    mutationFn: async () => {
      const response = await api.post(
        `/workspaces/${selectedWorkspace!.id}/invitations`,
        {
          email: inviteEmail.trim(),
          role: inviteRole,
        }
      );

      return response.data.data as {
        invitation: Invitation;
        token: string;
      };
    },
    onSuccess: (result) => {
      setCreatedInvitations((previous) => [
        result.invitation,
        ...previous,
      ]);

      setInvitationToken(result.token);
      setInviteEmail("");
      setError("");
    },
    onError: (err: any) => {
      setError(
        err.response?.data?.message ?? "Unable to create invitation"
      );
    },
  });

  // Change member role
  const updateRole = useMutation({
    mutationFn: async ({
      memberId,
      role,
    }: {
      memberId: string;
      role: MemberRole;
    }) => {
      const response = await api.patch(
        `/workspaces/${selectedWorkspace!.id}/members/${memberId}/role`,
        { role }
      );

      return response.data.data.member;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-members", selectedWorkspace?.id],
      });
    },
    onError: (err: any) => {
      setError(
        err.response?.data?.message ?? "Unable to update member role"
      );
    },
  });

  // Remove member
  const removeMember = useMutation({
    mutationFn: async (memberId: string) => {
      await api.delete(
        `/workspaces/${selectedWorkspace!.id}/members/${memberId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-members", selectedWorkspace?.id],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
    onError: (err: any) => {
      setError(
        err.response?.data?.message ?? "Unable to remove member"
      );
    },
  });

  // Revoke an invitation created in this session
  const revokeInvitation = useMutation({
    mutationFn: async (invitationId: string) => {
      await api.delete(
        `/workspaces/${selectedWorkspace!.id}/invitations/${invitationId}`
      );

      return invitationId;
    },
    onSuccess: (invitationId) => {
      setCreatedInvitations((previous) =>
        previous.filter((item) => item.id !== invitationId)
      );
    },
    onError: (err: any) => {
      setError(
        err.response?.data?.message ?? "Unable to revoke invitation"
      );
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    createWorkspace.mutate();
  }

  function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setInvitationToken("");
    inviteMember.mutate();
  }

  async function copyToken() {
    if (!invitationToken) return;

    try {
      await navigator.clipboard.writeText(invitationToken);
      setError("");
    } catch {
      setError("Unable to copy token. Please copy it manually.");
    }
  }

  function closeManagement() {
    setSelectedWorkspace(null);
    setInvitationToken("");
    setCreatedInvitations([]);
    setInviteEmail("");
    setInviteRole("MEMBER");
    setError("");
  }

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-indigo-400">Your team spaces</p>
          <h1 className="mt-2 text-3xl font-semibold">Workspaces</h1>
          <p className="mt-2 text-slate-400">
            Organise your teams and projects in one place.
          </p>
        </div>

        <button
          onClick={() => setShowForm((value) => !value)}
          className="flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-3 text-sm font-medium hover:bg-indigo-400"
        >
          <Plus size={18} />
          Create workspace
        </button>
      </div>

      {/* Create workspace form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-8 max-w-xl space-y-4 rounded-xl border border-white/10 bg-slate-900 p-6"
        >
          <h2 className="text-lg font-semibold">New workspace</h2>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Workspace name
            </label>
            <input
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Engineering Team"
              className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Description
            </label>
            <textarea
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this workspace for?"
              rows={3}
              className="w-full resize-none rounded-lg border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-indigo-500"
            />
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={createWorkspace.isPending}
              className="rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium hover:bg-indigo-400 disabled:opacity-60"
            >
              {createWorkspace.isPending
                ? "Creating..."
                : "Create workspace"}
            </button>

            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Workspace loading and errors */}
      {isLoading && (
        <p className="mt-10 text-slate-400">Loading workspaces...</p>
      )}

      {isError && (
        <p className="mt-10 text-red-400">
          Unable to load workspaces. Please refresh and try again.
        </p>
      )}

      {/* Empty state */}
      {!isLoading && !isError && workspaces.length === 0 && (
        <div className="mt-10 rounded-xl border border-dashed border-white/15 bg-slate-900/50 p-12 text-center">
          <Users className="mx-auto text-slate-500" size={36} />
          <h2 className="mt-4 text-lg font-medium">
            No workspaces yet
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Create your first workspace to get started.
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="mt-5 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium hover:bg-indigo-400"
          >
            Create your first workspace
          </button>
        </div>
      )}

      {/* Workspace cards */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {workspaces.map((workspace) => (
          <div
            key={workspace.id}
            className="rounded-xl border border-white/10 bg-slate-900 p-5 transition hover:border-indigo-500/30"
          >
            <button
              onClick={() =>
                navigate(`/projects?workspaceId=${workspace.id}`)
              }
              className="group w-full text-left"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                  <FolderKanban size={21} />
                </div>

                <ArrowRight
                  size={18}
                  className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-indigo-400"
                />
              </div>

              <h3 className="mt-5 text-lg font-semibold">
                {workspace.name}
              </h3>

              <p className="mt-2 line-clamp-2 min-h-10 text-sm text-slate-400">
                {workspace.description || "No description provided."}
              </p>
            </button>

            <div className="mt-5 flex items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <Users size={14} />
                {workspace._count?.members ?? 0} members
              </span>

              <span className="flex items-center gap-1.5">
                <FolderKanban size={14} />
                {workspace._count?.projects ?? 0} projects
              </span>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-xs text-slate-500">
                Created {new Date(workspace.createdAt).toLocaleDateString()}
              </span>

              <button
                onClick={() => {
                  setSelectedWorkspace(workspace);
                  setError("");
                }}
                className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 hover:border-indigo-500/40 hover:text-white"
              >
                <UserCog size={14} />
                Manage
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Workspace management panel */}
      {selectedWorkspace && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:p-8">
          <div className="my-auto w-full max-w-3xl rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-indigo-400">
                  Workspace management
                </p>
                <h2 className="mt-1 text-2xl font-semibold">
                  {selectedWorkspace.name}
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  Manage members and invitations.
                </p>
              </div>

              <button
                onClick={closeManagement}
                className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white"
                aria-label="Close workspace management"
              >
                <X size={20} />
              </button>
            </div>

            {error && (
              <p className="mt-5 rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            {/* Members */}
            <section className="mt-7">
              <h3 className="flex items-center gap-2 font-semibold">
                <Users size={17} />
                Workspace members
              </h3>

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

              <div className="mt-4 space-y-3">
                {(membersQuery.data ?? []).map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-col gap-3 rounded-xl border border-white/10 bg-slate-950 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-sm font-semibold text-indigo-300">
                        {member.user.name?.charAt(0).toUpperCase() || "U"}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-200">
                          {member.user.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {member.user.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {member.role === "OWNER" ? (
                        <span className="rounded-md bg-indigo-500/15 px-3 py-2 text-xs font-medium text-indigo-300">
                          OWNER
                        </span>
                      ) : (
                        <>
                          <select
                            value={member.role}
                            disabled={updateRole.isPending}
                            onChange={(event) =>
                              updateRole.mutate({
                                memberId: member.id,
                                role: event.target.value as MemberRole,
                              })
                            }
                            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-300 outline-none focus:border-indigo-500"
                          >
                            {roles.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </select>

                          <button
                            title="Remove member"
                            disabled={removeMember.isPending}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove ${member.user.name} from this workspace?`
                                )
                              ) {
                                removeMember.mutate(member.id);
                              }
                            }}
                            className="rounded-lg border border-red-500/20 p-2 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}

                {!membersQuery.isLoading &&
                  !membersQuery.isError &&
                  (membersQuery.data ?? []).length === 0 && (
                    <p className="text-sm text-slate-500">
                      No members found.
                    </p>
                  )}
              </div>
            </section>

            {/* Invite member */}
            <section className="mt-8 border-t border-white/10 pt-7">
              <h3 className="flex items-center gap-2 font-semibold">
                <Mail size={17} />
                Invite a member
              </h3>

              <form
                onSubmit={handleInvite}
                className="mt-4 grid gap-3 sm:grid-cols-[1fr_150px_auto]"
              >
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  placeholder="person@example.com"
                  className="min-w-0 rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                />

                <select
                  value={inviteRole}
                  onChange={(event) =>
                    setInviteRole(event.target.value as MemberRole)
                  }
                  className="rounded-lg border border-white/10 bg-slate-950 px-3 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={inviteMember.isPending}
                  className="flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-3 text-sm font-medium hover:bg-indigo-400 disabled:opacity-50"
                >
                  <Plus size={16} />
                  {inviteMember.isPending ? "Inviting..." : "Invite"}
                </button>
              </form>

              {invitationToken && (
                <div className="mt-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">
                  <p className="text-sm font-medium text-indigo-300">
                    Invitation created
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    Share this token with the invited user. They can accept
                    the invitation after signing in with the invited email.
                  </p>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      readOnly
                      value={invitationToken}
                      className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-slate-300"
                    />

                    <button
                      type="button"
                      onClick={copyToken}
                      className="flex items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200 hover:bg-white/5"
                    >
                      <Copy size={14} />
                      Copy token
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Invitations created during this session */}
            <section className="mt-8 border-t border-white/10 pt-7">
              <h3 className="font-semibold">Invitations created here</h3>

              <p className="mt-1 text-xs text-slate-500">
                This list only contains invitations created during this
                page session.
              </p>

              <div className="mt-4 space-y-2">
                {createdInvitations.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-white/10 bg-slate-950 p-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm text-slate-200">
                        {invitation.email}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {invitation.role} · Expires{" "}
                        {new Date(
                          invitation.expiresAt
                        ).toLocaleDateString()}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={revokeInvitation.isPending}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Revoke invitation for ${invitation.email}?`
                          )
                        ) {
                          revokeInvitation.mutate(invitation.id);
                        }
                      }}
                      className="rounded-lg border border-red-500/20 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      Revoke invitation
                    </button>
                  </div>
                ))}

                {createdInvitations.length === 0 && (
                  <p className="text-sm text-slate-500">
                    No invitations created in this session.
                  </p>
                )}
              </div>
            </section>

            <div className="mt-8 flex justify-end border-t border-white/10 pt-5">
              <button
                onClick={closeManagement}
                className="rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
