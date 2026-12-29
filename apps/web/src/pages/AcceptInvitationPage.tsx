
import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, TicketCheck } from "lucide-react";

import { api } from "../api/client";

interface AcceptInvitationResponse {
  workspaceId: string;
  role: string;
}

export default function AcceptInvitationPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [token, setToken] = useState(
    searchParams.get("token") ?? ""
  );

  const [error, setError] = useState("");

  const acceptInvitation = useMutation({
    mutationFn: async () => {
      const response = await api.post(
        "/workspaces/invitations/accept",
        { token: token.trim() }
      );

      return response.data.data as AcceptInvitationResponse;
    },

    onSuccess: (result) => {
      navigate(`/projects?workspaceId=${result.workspaceId}`);
    },

    onError: (err: any) => {
      setError(
        err.response?.data?.message ??
          "Unable to accept this invitation. Please check your token."
      );
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token.trim()) {
      setError("Please enter your invitation token.");
      return;
    }

    setError("");
    acceptInvitation.mutate();
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center">
      <div className="w-full rounded-2xl border border-white/10 bg-slate-900 p-7 sm:p-9">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
          <TicketCheck size={27} />
        </div>

        <h1 className="mt-6 text-2xl font-semibold">
          Accept workspace invitation
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-400">
          Enter the invitation token shared with you to join the
          workspace. Make sure you're signed in using the email
          address that received the invitation.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Invitation token
            </label>

            <textarea
              required
              rows={4}
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="Paste your invitation token here..."
              className="w-full resize-none rounded-lg border border-white/10 bg-slate-950 px-4 py-3 font-mono text-xs leading-6 text-slate-200 outline-none focus:border-indigo-500"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={acceptInvitation.isPending || !token.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-500 px-5 py-3 text-sm font-medium hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 size={17} />
            {acceptInvitation.isPending
              ? "Accepting invitation..."
              : "Accept invitation"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate("/workspaces")}
          className="mt-4 w-full rounded-lg border border-white/10 px-4 py-3 text-sm text-slate-300 hover:bg-white/5"
        >
          Back to workspaces
        </button>
      </div>
    </div>
  );
}
