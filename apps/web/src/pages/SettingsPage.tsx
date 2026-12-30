import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../api/client";
import Segmented from "../components/Segmented";
import { Button, Field, FormError, PageHeader, Panel } from "../components/ui";
import { useAuth, type User } from "../context/AuthContext";
import PasswordInput from "../features/auth/PasswordInput";
import { useAction, usePageTitle } from "../lib/hooks";
import { setTheme, useTheme } from "../lib/theme";

export default function SettingsPage() {
  usePageTitle("Settings");
  const { logout } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const signOut = useAction(logout, { onSuccess: () => navigate("/login") });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Settings" />
      <div className="mt-6 space-y-5">
        <ProfileForm />
        <Panel title="Appearance">
          <Segmented
            legend="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </Panel>
        <PasswordForm />
        <Panel title="Session">
          <Button
            variant="secondary"
            loading={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            Log out
          </Button>
        </Panel>
      </div>
    </div>
  );
}

function ProfileForm() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user!.name);

  const save = useAction(
    async () => (await api.patch("/auth/me", { name })).data.data.user as User,
    { success: "Profile saved", inlineError: true, onSuccess: setUser }
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Panel title="Profile">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Full name">
          {(field) => (
            <input
              {...field}
              required
              minLength={2}
              maxLength={50}
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="control"
            />
          )}
        </Field>
        <Field label="Email" hint="Your email can't be changed.">
          {(field) => (
            <input {...field} disabled value={user!.email} className="control" />
          )}
        </Field>
        <FormError error={save.error} />
        <Button
          type="submit"
          loading={save.isPending}
          disabled={name.trim() === user!.name}
        >
          Save profile
        </Button>
      </form>
    </Panel>
  );
}

function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const change = useAction(
    () => api.post("/auth/change-password", { currentPassword, newPassword }),
    {
      success: "Password changed",
      inlineError: true,
      onSuccess: () => {
        setCurrentPassword("");
        setNewPassword("");
      },
    }
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    change.mutate();
  }

  return (
    <Panel title="Password">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Current password">
          {(field) => (
            <PasswordInput
              {...field}
              required
              maxLength={72}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          )}
        </Field>
        <Field
          label="New password"
          hint="At least 8 characters. This signs you out on your other devices."
        >
          {(field) => (
            <PasswordInput
              {...field}
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          )}
        </Field>
        <FormError error={change.error} />
        <Button type="submit" loading={change.isPending}>
          Change password
        </Button>
      </form>
    </Panel>
  );
}
