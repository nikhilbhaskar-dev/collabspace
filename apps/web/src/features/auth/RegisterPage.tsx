import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";

import { Button, Field, FormError } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { usePageTitle } from "../../lib/hooks";
import PasswordInput from "./PasswordInput";

export default function RegisterPage() {
  usePageTitle("Create account");
  const { register } = useAuth();
  const { state } = useLocation();

  const [name, setName] = useState("");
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
      await register(name, email, password);
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Create your account</h1>
      <p className="mt-2 text-muted">Set up a workspace and invite your team.</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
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

        <Field label="Password" hint="At least 8 characters.">
          {(field) => (
            <PasswordInput
              {...field}
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>

        <FormError error={error} />

        <Button type="submit" loading={submitting} className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted">
        Already have an account?{" "}
        <Link
          to="/login"
          state={state}
          className="font-semibold text-brand-ink underline underline-offset-4"
        >
          Log in
        </Link>
      </p>
    </>
  );
}
