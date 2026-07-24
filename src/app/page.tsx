import Link from "next/link";
import { prisma } from "@/server/db";
import { getSessionUserId } from "@/server/session";
import { dayKey, dailyRepIndex } from "@/server/retention";
import { primaryUnlockPath, unlockPathSchema } from "@/server/agent-profile";
import { z } from "zod";

export const dynamic = "force-dynamic";

const COUNTERPART_LABEL: Record<string, string> = {
  safety: "Safety-driven",
  evidence: "Evidence-driven",
  stakes: "Stakes-driven",
  directness: "Directness-driven",
};

const DIFFICULTY_LABEL: Record<number, string> = {
  1: "Approachable",
  2: "Moderate",
  3: "Guarded",
};

export default async function Home() {
  const userId = await getSessionUserId();
  const reps = await prisma.rep.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      slug: true,
      title: true,
      objective: true,
      turnBudget: true,
      agents: { select: { name: true, resistanceLevel: true, unlockPaths: true } },
    },
  });

  // Daily rep (date-seeded) + per-user attempt counts + streak.
  const key = dayKey(new Date());
  const dailySlug = reps.length ? reps[dailyRepIndex(key, reps.length)].slug : null;

  const countsBySlug = new Map<string, number>();
  let streak = 0;
  if (userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { streakCount: true },
    });
    streak = user?.streakCount ?? 0;
    const grouped = await prisma.repAttempt.groupBy({
      by: ["repId"],
      where: { userId, status: "COMPLETED" },
      _count: { _all: true },
    });
    const repIdToSlug = new Map(
      (await prisma.rep.findMany({ select: { id: true, slug: true } })).map((r) => [r.id, r.slug]),
    );
    for (const g of grouped) {
      const slug = repIdToSlug.get(g.repId);
      if (slug) countsBySlug.set(slug, g._count._all);
    }
  }

  const daily = reps.find((r) => r.slug === dailySlug);

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16 flex-1">
      <header className="mb-10 rise-in">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold tracking-[0.2em] uppercase text-pine">
            ScrumLabs
          </p>
          <div className="flex items-center gap-4">
            {streak > 0 && (
              <span className="text-sm font-semibold text-amber" title="Daily streak">
                🔥 {streak}-day streak
              </span>
            )}
            <Link
              href="/history"
              className="text-sm font-semibold text-ink-soft hover:text-pine transition-colors"
            >
              Your progress →
            </Link>
          </div>
        </div>
        <h1 className="font-display text-5xl leading-[1.08] mb-4">
          Reps for PM interviews.
        </h1>
        <p className="text-lg text-ink-soft max-w-md leading-relaxed">
          Short, bounded practice scenarios with feedback that quotes your own
          words back to you. One rep at a time.
        </p>
      </header>

      {/* Daily rep */}
      {daily && (
        <Link
          href={`/rep/${daily.slug}`}
          className="group block rounded-2xl border-2 border-amber/40 bg-amber-tint/40 p-6 mb-4 transition-all hover:border-amber hover:shadow-[0_10px_30px_-12px_rgba(185,118,42,0.3)] rise-in"
        >
          <div className="flex items-center justify-between gap-4 mb-1">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-amber">
              Today&apos;s rep
            </p>
            {streak > 0 && (
              <span className="text-xs font-semibold text-amber">
                Keep your {streak}-day streak alive
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl text-ink group-hover:text-pine-deep transition-colors">
            {daily.title}
          </h2>
          <p className="text-ink-soft text-sm mt-1">{daily.objective}</p>
        </Link>
      )}

      {/* Assessment CTA */}
      <Link
        href="/assessment"
        className="group block rounded-2xl border-2 border-pine/30 bg-pine-tint/50 p-6 mb-8 transition-all hover:border-pine hover:shadow-[0_10px_30px_-12px_rgba(35,79,59,0.3)] rise-in"
      >
        <div className="flex items-baseline justify-between gap-4 mb-1">
          <h2 className="font-display text-2xl text-pine-deep">Placement Assessment</h2>
          <span className="shrink-0 rounded-full bg-pine text-paper-raised px-3 py-1 text-xs font-semibold">
            ~25 min
          </span>
        </div>
        <p className="text-pine-deep/80 text-sm leading-relaxed">
          Three conversations, three very different people. Find out your style,
          who you read well, and what to practice next.
        </p>
      </Link>

      <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-4">
        The rep library
      </p>
      <section className="space-y-4">
        {reps.map((rep) => {
          const agent = rep.agents[0];
          const paths = z.array(unlockPathSchema).catch([]).parse(agent?.unlockPaths ?? []);
          const counterpartType = agent ? primaryUnlockPath(paths) : "safety";
          const attempts = countsBySlug.get(rep.slug) ?? 0;
          return (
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
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-line/40 px-2.5 py-1 font-medium text-ink">
                  {COUNTERPART_LABEL[counterpartType] ?? counterpartType}
                </span>
                <span className="rounded-full bg-line/40 px-2.5 py-1 font-medium text-ink">
                  {DIFFICULTY_LABEL[agent?.resistanceLevel ?? 2]}
                </span>
                {agent && (
                  <span className="text-ink-soft">across from {agent.name}</span>
                )}
                {attempts > 0 && (
                  <span className="ml-auto font-semibold text-pine">
                    {attempts === 1 ? "Practiced once" : `Practiced ${attempts}×`} · Practice again →
                  </span>
                )}
                {attempts === 0 && (
                  <span className="ml-auto font-semibold text-pine group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
                    Start <span aria-hidden>→</span>
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </section>
    </main>
  );
}
