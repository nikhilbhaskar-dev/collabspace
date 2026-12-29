
import { Link, Outlet } from "react-router-dom";

export default function AuthLayout() {
  return (
    <main className="flex min-h-screen bg-slate-950 text-white">
      <section className="hidden flex-1 flex-col justify-between border-r border-white/10 p-12 lg:flex">
        <Link to="/login" className="text-2xl font-bold tracking-tight">
          Collab<span className="text-indigo-400">Space</span>
        </Link>

        <div className="max-w-xl">
          <p className="mb-5 text-sm font-medium uppercase tracking-[0.25em] text-indigo-400">
            Work better, together
          </p>
          <h1 className="text-5xl font-semibold leading-tight">
            Your team's work.
            <br />
            One collaborative space.
          </h1>
          <p className="mt-6 text-lg leading-8 text-slate-400">
            Bring projects, tasks and conversations together.
            Keep your team moving forward.
          </p>
        </div>

        <p className="text-sm text-slate-500">
          © {new Date().getFullYear()} CollabSpace
        </p>
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <Link to="/login" className="text-2xl font-bold">
              Collab<span className="text-indigo-400">Space</span>
            </Link>
          </div>
          <Outlet />
        </div>
      </section>
    </main>
  );
}
