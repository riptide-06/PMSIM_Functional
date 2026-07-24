import Link from "next/link";
import { z } from "zod";
import { prisma } from "@/server/db";
import { getSessionUserId } from "@/server/session";
import { SignInBox } from "@/components/sign-in-box";
import { CohortJoin } from "@/components/cohort-join";
import { buildFamilyProgress, type ProgressAttemptInput } from "@/server/profile";
import { criterionFamilySchema } from "@/server/transcript";

export const dynamic = "force-dynamic";

const FAMILY_LABEL: Record<string, string> = {
  discovery: "Discovery & probing",
  listening: "Reading the room",
  action: "Driving to action",
  prioritization: "Prioritization",
  pressure_comm: "Communicating under pressure",
};

const BAND_DOT: Record<string, string> = {
  Strong: "bg-pine",
  Solid: "bg-pine/70",
  Developing: "bg-amber",
  "Needs reps": "bg-amber/70",
};

const TREND_ICON: Record<string, string> = { up: "↗", flat: "→", down: "↘" };
const TREND_COLOR: Record<string, string> = {
  up: "text-pine",
  flat: "text-ink-soft",
  down: "text-amber",
};

const bandsSchema = z.array(
  z.object({ criterion: z.string(), family: criterionFamilySchema, band: z.enum(["Needs reps", "Developing", "Solid", "Strong"]) }),
);

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string }>;
}) {
  const { auth } = await searchParams;
  const userId = await getSessionUserId();
  const user = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        select: {
          email: true,
          isGuest: true,
          streakCount: true,
          longestStreak: true,
          cohortCode: true,
          cohort: { select: { name: true } },
        },
      })
    : null;

  const attempts = userId
    ? await prisma.repAttempt.findMany({
        where: { userId, status: "COMPLETED" },
        orderBy: { completedAt: "asc" },
        select: {
          id: true,
          criterionBands: true,
          internalScores: true,
          completedAt: true,
          createdAt: true,
          rep: { select: { title: true, slug: true } },
        },
      })
    : [];

  // Per-family band trends (bands only).
  const progressInputs: ProgressAttemptInput[] = attempts
    .map((a) => {
      const bands = bandsSchema.safeParse(a.criterionBands);
      if (!bands.success || !a.completedAt) return null;
      const scores = z.record(z.string(), z.number()).catch({}).parse(a.internalScores);
      return { completedAt: a.completedAt, criterionBands: bands.data, internalScores: scores };
    })
    .filter((x): x is ProgressAttemptInput => x !== null);
  const progress = buildFamilyProgress(progressInputs);

  const bandsOf = (raw: unknown): { criterion: string; band: string }[] =>
    Array.isArray(raw) ? (raw as { criterion: string; band: string }[]) : [];

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-14 flex-1 rise-in">
      <Link
        href="/"
        className="text-sm font-semibold text-ink-soft hover:text-pine transition-colors"
      >
        ← All reps
      </Link>
      <div className="flex items-center justify-between gap-4 mt-6 mb-8">
        <h1 className="font-display text-4xl">Your progress</h1>
        {user && user.streakCount > 0 && (
          <div className="text-right">
            <p className="font-display text-2xl text-amber">🔥 {user.streakCount}</p>
            <p className="text-xs text-ink-soft">
              day streak{user.longestStreak > user.streakCount ? ` · best ${user.longestStreak}` : ""}
            </p>
          </div>
        )}
      </div>

      {auth === "ok" && (
        <p className="mb-6 rounded-xl bg-pine-tint border border-pine/25 px-4 py-3 text-sm text-pine-deep">
          You&apos;re signed in{user?.email ? ` as ${user.email}` : ""}. Your history is saved.
        </p>
      )}
      {auth === "invalid" && (
        <p className="mb-6 rounded-xl bg-amber-tint border border-amber/40 px-4 py-3 text-sm text-amber">
          That sign-in link is invalid or expired — request a fresh one below.
        </p>
      )}

      {/* Per-family band timeline */}
      {progress.length > 0 && (
        <div className="rounded-2xl border border-line bg-paper-raised p-7 mb-6">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-4">
            Competencies over time
          </p>
          <div className="space-y-3">
            {progress.map((p) => (
              <div key={p.family} className="flex items-center justify-between gap-4">
                <span className="text-[15px] font-medium min-w-0 truncate">
                  {FAMILY_LABEL[p.family] ?? p.family}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex gap-1" title="Band per rep, oldest to newest">
                    {p.points.map((b, i) => (
                      <span key={i} className={`h-2.5 w-2.5 rounded-full ${BAND_DOT[b] ?? "bg-line"}`} />
                    ))}
                  </div>
                  <span className="text-sm font-semibold w-24 text-right">{p.currentBand}</span>
                  <span className={`text-lg ${TREND_COLOR[p.trend]}`} title={`Trend: ${p.trend}`}>
                    {TREND_ICON[p.trend]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cohort */}
      {userId && (
        <div className="mb-6">
          <CohortJoin
            initialCohortName={user?.cohort?.name}
            initialCohortCode={user?.cohortCode}
          />
        </div>
      )}

      {/* Attempt list */}
      {attempts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper-raised/60 p-8 text-center mb-8">
          <p className="font-medium mb-1">No completed reps yet.</p>
          <p className="text-sm text-ink-soft mb-4">Your first one takes about 8 minutes.</p>
          <Link
            href="/"
            className="inline-block rounded-xl bg-pine text-paper-raised font-semibold px-6 py-3 hover:bg-pine-deep transition-colors"
          >
            Start a rep
          </Link>
        </div>
      ) : (
        <div className="space-y-3 mb-8">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft">
            Every rep
          </p>
          {[...attempts].reverse().map((a) => (
            <div
              key={a.id}
              className="rounded-2xl border border-line bg-paper-raised px-6 py-4 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{a.rep.title}</p>
                <p className="text-xs text-ink-soft">
                  {a.completedAt?.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="shrink-0 flex items-center gap-1.5" title="Bands earned">
                {bandsOf(a.criterionBands).map((b, i) => (
                  <span
                    key={i}
                    className={`h-2.5 w-2.5 rounded-full ${BAND_DOT[b.band] ?? "bg-line"}`}
                    title={`${b.criterion}: ${b.band}`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {(!user || user.isGuest) && <SignInBox />}
    </main>
  );
}
