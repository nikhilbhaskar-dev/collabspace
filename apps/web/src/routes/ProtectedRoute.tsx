import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { LoaderCircle } from "lucide-react";

import Logo from "../components/Logo";
import { Button } from "../components/ui";
import { useAuth } from "../context/AuthContext";

function Connecting() {
  const { status, refreshUser } = useAuth();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <Logo />
        {status === "offline" ? (
          <div role="alert" className="mt-6">
            <p className="font-semibold">Can't reach the server</p>
            <p className="mt-1 text-sm text-muted">
              It may be starting up. Wait a moment, then try again.
            </p>
            <Button className="mt-4" onClick={() => void refreshUser()}>
              Try again
            </Button>
          </div>
        ) : (
          <div role="status" className="mt-6 text-sm text-muted">
            <LoaderCircle className="mx-auto mb-3 animate-spin" aria-hidden />
            {slow
              ? "Waking up the server. This can take up to a minute."
              : "Loading…"}
          </div>
        )}
      </div>
    </main>
  );
}

export function ProtectedRoute() {
  const { user, status } = useAuth();
  const location = useLocation();

  if (user) return <Outlet />;
  if (status !== "ready") return <Connecting />;

  // Remember the target so that e.g. invitation links survive signing in.
  return (
    <Navigate
      to="/login"
      replace
      state={{ from: location.pathname + location.search }}
    />
  );
}

export function GuestRoute() {
  const { user, status } = useAuth();
  const location = useLocation();

  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? "/"} replace />;
  }

  return status === "ready" ? <Outlet /> : <Connecting />;
}
