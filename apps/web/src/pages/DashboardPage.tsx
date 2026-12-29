
import { useAuth } from "../context/AuthContext";

const stats = [
  { label: "Workspaces", value: "—" },
  { label: "Projects", value: "—" },
  { label: "My tasks", value: "—" },
  { label: "Completed", value: "—" },
];

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-7xl">
      <div>
        <p className="text-sm text-indigo-400">Overview</p>
        <h1 className="mt-2 text-3xl font-semibold">
          Welcome back, {user?.name?.split(" ")[0]}
        </h1>
        <p className="mt-2 text-slate-400">
          Here's what's happening across your workspace.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/10 bg-slate-900 p-5"
          >
            <p className="text-sm text-slate-400">{stat.label}</p>
            <p className="mt-3 text-3xl font-semibold">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-dashed border-white/15 bg-slate-900/50 p-10 text-center">
        <h2 className="text-lg font-medium">Your workspace starts here</h2>
        <p className="mt-2 text-sm text-slate-400">
          Workspace and project data will appear here once we connect the APIs.
        </p>
      </div>
    </div>
  );
}
