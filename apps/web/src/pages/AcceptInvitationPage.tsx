import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import { Button, Field, FormError, PageHeader, Panel } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useAction, usePageTitle } from "../lib/hooks";

export default function AcceptInvitationPage() {
  usePageTitle("Join a workspace");
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") ?? "");

  const accept = useAction(
    async () => {
      const response = await api.post("/workspaces/invitations/accept", {
        token: token.trim(),
      });
      return response.data.data as { workspaceId: string };
    },
    {
      success: "Welcome to the workspace",
      inlineError: true,
      onSuccess: ({ workspaceId }) =>
        navigate(`/projects?workspaceId=${workspaceId}`, { replace: true }),
    }
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    accept.mutate();
  }

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader
        title="Join a workspace"
        description={
          <>
            You're signed in as <strong className="text-ink">{user!.email}</strong>.
            The invitation has to be for this address.
          </>
        }
      />
      <Panel className="mt-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Invitation token" hint="Filled in for you when you open an invitation link.">
            {(field) => (
              <input
                {...field}
                required
                autoComplete="off"
                spellCheck={false}
                value={token}
                onChange={(event) => setToken(event.target.value)}
                className="control"
              />
            )}
          </Field>
          <FormError error={accept.error} />
          <Button type="submit" loading={accept.isPending} className="w-full">
            Join workspace
          </Button>
        </form>
      </Panel>
    </div>
  );
}
