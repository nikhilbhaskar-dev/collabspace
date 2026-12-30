import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";

import { Button, Field, FormError } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { usePageTitle } from "../../lib/hooks";
import PasswordInput from "./PasswordInput";

export default function LoginPage() {
  usePageTitle("Log in");
  const { login } = useAuth();
  const { state } = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      // GuestRoute redirects as soon as the user is set.
      await login(email, password);
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
      <p className="mt-2 text-muted">Log in to pick up where you left off.</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Field label="Email">
          {(field) => (
            <input
              {...field}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="control"
            />
          )}
        </Field>

        <Field label="Password">
          {(field) => (
            <PasswordInput
              {...field}
              required
              maxLength={72}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>

        <FormError error={error} />

        <Button type="submit" loading={submitting} className="w-full">
          Log in
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted">
        New to CollabSpace?{" "}
        <Link
          to="/register"
          state={state}
          className="font-semibold text-brand-ink underline underline-offset-4"
        >
          Create an account
        </Link>
      </p>
    </>
  );
}
