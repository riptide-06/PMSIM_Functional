import { prisma } from "./db";

/**
 * Retention mechanics (build plan §5): the daily rep and the streak counter.
 * Day boundaries use a fixed timezone so "today" is stable regardless of where
 * the server runs.
 */

const TZ = "America/Los_Angeles";

/** YYYY-MM-DD for a date in the product's fixed timezone. */
export function dayKey(date: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Previous day's key (for streak continuity checks). Pure calendar arithmetic
 *  on the YYYY-MM-DD key — must NOT re-apply the timezone (that would shift the
 *  UTC-midnight date back an extra day). */
export function previousDayKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Deterministic date-seeded daily rep pick. Everyone gets the same rep on the
 * same day; it rotates through the published reps.
 */
export function dailyRepIndex(key: string, repCount: number): number {
  if (repCount <= 0) return 0;
  // Days since epoch from the YYYY-MM-DD key — stable and monotonic.
  const [y, m, d] = key.split("-").map(Number);
  const daysSinceEpoch = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return ((daysSinceEpoch % repCount) + repCount) % repCount;
}

export interface StreakUpdate {
  streakCount: number;
  longestStreak: number;
  lastRepDay: string;
  incremented: boolean;
}

/**
 * Compute the new streak given the prior state and today's key.
 * - same day as last rep → unchanged
 * - exactly the next day → +1
 * - any longer gap (or first ever) → reset to 1
 */
export function computeStreak(
  prior: { streakCount: number; longestStreak: number; lastRepDay: string | null },
  todayKey: string,
): StreakUpdate {
  if (prior.lastRepDay === todayKey) {
    return {
      streakCount: prior.streakCount,
      longestStreak: prior.longestStreak,
      lastRepDay: todayKey,
      incremented: false,
    };
  }
  const continues = prior.lastRepDay === previousDayKey(todayKey);
  const streakCount = continues ? prior.streakCount + 1 : 1;
  return {
    streakCount,
    longestStreak: Math.max(prior.longestStreak, streakCount),
    lastRepDay: todayKey,
    incremented: true,
  };
}

/**
 * Persist a streak update for a user on rep completion. `now` is injectable so
 * tests can advance a fake clock across day boundaries.
 */
export async function recordRepForStreak(
  userId: string,
  now: Date = new Date(),
): Promise<StreakUpdate> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { streakCount: true, longestStreak: true, lastRepDay: true },
  });
  if (!user) {
    return { streakCount: 0, longestStreak: 0, lastRepDay: dayKey(now), incremented: false };
  }
  const update = computeStreak(user, dayKey(now));
  await prisma.user.update({
    where: { id: userId },
    data: {
      streakCount: update.streakCount,
      longestStreak: update.longestStreak,
      lastRepDay: update.lastRepDay,
    },
  });
  return update;
}
