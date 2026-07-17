import Link from "next/link";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const reps = await prisma.rep.findMany({
    select: {
      slug: true,
      title: true,
      userRole: true,
      objective: true,
      turnBudget: true,
      agents: { select: { name: true, role: true } },
    },
  });

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16 flex-1">
      <header className="mb-14 rise-in">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold tracking-[0.2em] uppercase text-pine">
            ScrumLabs
          </p>
          <Link
            href="/history"
            className="text-sm font-semibold text-ink-soft hover:text-pine transition-colors"
          >
            Your reps →
          </Link>
        </div>
        <h1 className="font-display text-5xl leading-[1.08] mb-4">
          Reps for PM interviews.
        </h1>
        <p className="text-lg text-ink-soft max-w-md leading-relaxed">
          Short, bounded practice scenarios with feedback that quotes your own
          words back to you. One rep at a time.
        </p>
      </header>

      <Link
        href="/assessment"
        className="group block rounded-2xl border-2 border-pine/30 bg-pine-tint/50 p-7 mb-8 transition-all hover:border-pine hover:shadow-[0_10px_30px_-12px_rgba(35,79,59,0.3)] rise-in"
      >
        <div className="flex items-baseline justify-between gap-4 mb-2">
          <h2 className="font-display text-2xl text-pine-deep">
            Placement Assessment
          </h2>
          <span className="shrink-0 rounded-full bg-pine text-paper-raised px-3 py-1 text-xs font-semibold">
            ~25 min
          </span>
        </div>
        <p className="text-pine-deep/80 leading-relaxed mb-4">
          Three conversations, three very different people. Find out your style,
          who you read well, and what to practice next.
        </p>
        <p className="text-sm font-semibold text-pine group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
          Take the assessment <span aria-hidden>→</span>
        </p>
      </Link>

      <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-4">
        Or practice a single rep
      </p>

      <section className="space-y-4">
        {reps.map((rep) => (
          <Link
            key={rep.slug}
            href={`/rep/${rep.slug}`}
            className="group block rounded-2xl border border-line bg-paper-raised p-7 shadow-[0_1px_0_rgba(34,49,44,0.04)] transition-all hover:border-pine hover:shadow-[0_10px_30px_-12px_rgba(35,79,59,0.25)] rise-in"
          >
            <div className="flex items-baseline justify-between gap-4 mb-2">
              <h2 className="font-display text-2xl group-hover:text-pine-deep transition-colors">
                {rep.title}
              </h2>
              <span className="shrink-0 rounded-full bg-pine-tint px-3 py-1 text-xs font-semibold text-pine-deep">
                {rep.turnBudget} messages
              </span>
            </div>
            <p className="text-ink-soft leading-relaxed mb-4">{rep.objective}</p>
            <p className="text-sm text-ink-soft">
              You play: <span className="font-medium text-ink">{rep.userRole}</span>
              {rep.agents[0] && (
                <>
                  {" · "}across from{" "}
                  <span className="font-medium text-ink">{rep.agents[0].name}</span>
                </>
              )}
            </p>
            <p className="mt-5 text-sm font-semibold text-pine group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
              Start this rep <span aria-hidden>→</span>
            </p>
          </Link>
        ))}
      </section>
    </main>
  );
}
