import Link from "next/link";
import { prisma } from "@/server/db";
import { getSessionUserId } from "@/server/session";
import { SignInBox } from "@/components/sign-in-box";

export const dynamic = "force-dynamic";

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
        select: { email: true, isGuest: true },
      })
    : null;
  const attempts = userId
    ? await prisma.repAttempt.findMany({
        where: { userId, status: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          criterionBands: true,
          completedAt: true,
          rep: { select: { title: true, slug: true } },
        },
      })
    : [];

  const BAND_DOT: Record<string, string> = {
    Strong: "bg-pine",
    Solid: "bg-pine/70",
    Developing: "bg-amber",
    "Needs reps": "bg-amber/70",
  };
  const bandsOf = (raw: unknown): { criterion: string; band: string }[] =>
    Array.isArray(raw)
      ? (raw as { criterion: string; band: string }[])
      : [];

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-14 flex-1 rise-in">
      <Link
        href="/"
        className="text-sm font-semibold text-ink-soft hover:text-pine transition-colors"
      >
        ← All reps
      </Link>
      <h1 className="font-display text-4xl mt-6 mb-8">Your reps</h1>

      {auth === "ok" && (
        <p className="mb-6 rounded-xl bg-pine-tint border border-pine/25 px-4 py-3 text-sm text-pine-deep">
          You&apos;re signed in{user?.email ? ` as ${user.email}` : ""}. Your rep
          history is saved to this account.
        </p>
      )}
      {auth === "invalid" && (
        <p className="mb-6 rounded-xl bg-amber-tint border border-amber/40 px-4 py-3 text-sm text-amber">
          That sign-in link is invalid or expired — request a fresh one below.
        </p>
      )}

      {attempts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper-raised/60 p-8 text-center mb-8">
          <p className="font-medium mb-1">No completed reps yet.</p>
          <p className="text-sm text-ink-soft mb-4">
            Your first one takes about 8 minutes.
          </p>
          <Link
            href="/"
            className="inline-block rounded-xl bg-pine text-paper-raised font-semibold px-6 py-3 hover:bg-pine-deep transition-colors"
          >
            Start a rep
          </Link>
        </div>
      ) : (
        <div className="space-y-3 mb-8">
          {attempts.map((a) => (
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
