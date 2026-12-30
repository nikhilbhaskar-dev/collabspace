import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Settings,
  Users,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../lib/hooks";
import Logo from "../Logo";
import { Avatar, IconButton } from "../ui";

const navigation = [
  { label: "Overview", path: "/", icon: LayoutDashboard },
  { label: "My tasks", path: "/tasks", icon: ListChecks },
  { label: "Projects", path: "/projects", icon: FolderKanban },
  { label: "Workspaces", path: "/workspaces", icon: Users },
  { label: "Settings", path: "/settings", icon: Settings },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const signOut = useAction(logout, { onSuccess: () => navigate("/login") });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // Boards and tasks live under /workspaces/:id but belong to "Projects".
  const inProject = /^\/workspaces\/[^/]+\/projects/.test(pathname);
  const isCurrent = (path: string, isActive: boolean) =>
    inProject ? path === "/projects" : isActive;

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only rounded-lg bg-brand px-4 py-3 text-on-brand focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-line bg-surface p-4 md:flex">
        <Link to="/" className="mb-8 rounded-lg px-2 py-2">
          <Logo />
        </Link>

        <nav aria-label="Main" className="space-y-1">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors duration-150 ${
                  isCurrent(path, isActive)
                    ? "bg-brand-soft text-brand-ink"
                    : "text-muted hover:bg-sunken hover:text-ink"
                }`
              }
            >
              <Icon size={18} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex items-center gap-2.5 border-t border-line pt-4 pl-2">
          <Avatar name={user!.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user!.name}</p>
            <p className="truncate text-xs text-muted">{user!.email}</p>
          </div>
          <IconButton
            label="Log out"
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            <LogOut size={18} />
          </IconButton>
        </div>
      </aside>

      <header className="flex h-14 items-center border-b border-line bg-surface px-4 md:hidden">
        <Link to="/">
          <Logo />
        </Link>
      </header>

      <main id="main" className="px-4 pt-6 pb-28 md:ml-60 md:px-8 md:py-8">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {navigation.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            className={({ isActive }) =>
              `flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                isCurrent(path, isActive) ? "text-brand-ink" : "text-muted"
              }`
            }
          >
            <Icon size={20} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
