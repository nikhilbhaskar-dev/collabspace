import { Outlet } from "react-router-dom";

import Logo from "../Logo";

// A small, static picture of the product: the board the user is about to use.
const preview = [
  { title: "To do", dot: "bg-[#94a3b8]", cards: ["Write onboarding copy", "Audit colour contrast"] },
  { title: "In progress", dot: "bg-[#fbbf24]", cards: ["Invite flow", "Board filters", "Task history"] },
  { title: "Done", dot: "bg-[#2dd4bf]", cards: ["Project setup"] },
];

export default function AuthLayout() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <Outlet />
        </div>
      </section>

      <section className="hidden flex-col justify-center overflow-hidden bg-[#0b3b37] p-12 text-white lg:flex xl:p-16">
        <h2 className="max-w-md text-4xl leading-tight font-bold tracking-tight">
          See who's doing what, and what's next.
        </h2>
        <p className="mt-4 max-w-md text-[#b9d6d2]">
          Plan projects on a shared board, assign the work and keep the
          discussion next to the task.
        </p>

        <div aria-hidden className="mt-12 grid max-w-xl grid-cols-3 items-start gap-3">
          {preview.map(({ title, dot, cards }) => (
            <div key={title} className="rounded-xl bg-white/8 p-2.5">
              <p className="mb-2.5 flex items-center gap-2 px-1 text-xs font-semibold">
                <span className={`size-2 rounded-full ${dot}`} />
                {title}
              </p>
              <div className="space-y-2">
                {cards.map((card) => (
                  <p
                    key={card}
                    className="rounded-lg bg-[#f5f7f7] p-3 text-xs font-semibold text-[#14211f]"
                  >
                    {card}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
