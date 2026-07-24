import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

const FAMILY_SHORT: Record<string, string> = {
  discovery: "Discovery",
  listening: "Listening",
  action: "Action",
  prioritization: "Prioritization",
  pressure_comm: "Pressure comms",
};

const BAND_CHIP: Record<string, string> = {
  Strong: "bg-pine-tint text-pine-deep",
  Solid: "bg-pine-tint/70 text-pine-deep",
  Developing: "bg-amber-tint/70 text-amber",
  "Needs reps": "bg-amber-tint/50 text-amber",
};

export default async function CohortPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cohort = await prisma.cohort.findUnique({
    where: { code: code.toLowerCase() },
    select: {
      code: true,
      name: true,
      members: {
        select: {
          displayName: true,
          streakCount: true,
          profile: { select: { competencyAggregate: true } },
          _count: { select: { attempts: true } },
        },
      },
    },
  });
  if (!cohort) notFound();

  // Only members who set a display name appear. Ordered by reps completed —
  // an ordering, not a numeric leaderboard (no scores shown).
  const members = cohort.members
    .filter((m) => m.displayName)
    .map((m) => {
      const agg = Array.isArray(m.profile?.competencyAggregate)
        ? (m.profile!.competencyAggregate as { family: string; band: string }[])
        : [];
      // Count only COMPLETED attempts for the roster.
      return {
        displayName: m.displayName as string,
        streak: m.streakCount,
        repsCompleted: m._count.attempts,
        headlineBands: agg.slice(0, 3),
      };
    })
    .sort((a, b) => b.repsCompleted - a.repsCompleted);

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-14 flex-1 rise-in">
      <Link
        href="/"
        className="text-sm font-semibold text-ink-soft hover:text-pine transition-colors"
      >
        ← Home
      </Link>
      <h1 className="font-display text-4xl mt-6 mb-2">{cohort.name}</h1>
      <p className="text-ink-soft mb-8">
        {members.length} {members.length === 1 ? "person" : "people"} practicing together.
      </p>

      {members.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper-raised/60 p-8 text-center">
          <p className="font-medium mb-1">No one&apos;s on the roster yet.</p>
          <p className="text-sm text-ink-soft">
            Join with code <span className="font-mono font-semibold">{cohort.code}</span> from
            your progress page.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {members.map((m, i) => (
            <div
              key={i}
              className="rounded-2xl border border-line bg-paper-raised px-6 py-4"
            >
              <div className="flex items-center justify-between gap-4 mb-2">
                <p className="font-display text-lg">{m.displayName}</p>
                <div className="flex items-center gap-4 text-sm text-ink-soft shrink-0">
                  {m.streak > 0 && <span className="text-amber font-semibold">🔥 {m.streak}</span>}
                  <span>{m.repsCompleted} {m.repsCompleted === 1 ? "rep" : "reps"}</span>
                </div>
              </div>
              {m.headlineBands.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {m.headlineBands.map((b, j) => (
                    <span
                      key={j}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${BAND_CHIP[b.band] ?? "bg-line/40 text-ink"}`}
                    >
                      {FAMILY_SHORT[b.family] ?? b.family}: {b.band}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
