import { prisma } from "./db";
import { primaryUnlockPath, type UnlockPath } from "./agent-profile";
import { unlockPathSchema } from "./agent-profile";
import { buildPMProfile, type ProfileAttemptInput, type PMProfile } from "./profile";
import { bandSchema } from "./grading/types";
import { criterionFamilySchema } from "./transcript";
import { z } from "zod";
import { logEvent } from "./telemetry";

/**
 * Placement Assessment orchestration (build plan §4.1-4.3). The assessment is a
 * fixed sequence of reps; grades are computed per-rep as usual but only revealed
 * (as a profile) once all reps are done. Aggregation is pure computation over
 * stored grades (see profile.ts) — no model calls here.
 */

/** Fixed order: escalating difficulty, maximally varied counterpart types. */
export const ASSESSMENT_REP_SLUGS = [
  "slipping-standup", // Amanda — safety-driven
  "overcommitted-yes", // Marcus — evidence-driven
  "friday-ask", // Priya — directness-driven
] as const;

export const ASSESSMENT_TTL_DAYS = 7;

const storedBandsSchema = z.array(
  z.object({
    criterion: z.string(),
    family: criterionFamilySchema,
    band: bandSchema,
  }),
);

const storedStyleSchema = z.object({
  warmth: z.enum(["relational", "balanced", "directive"]),
  structure: z.enum(["improvisational", "balanced", "systematic"]),
  label: z.string(),
  register: z.string(),
  evidence: z.array(z.object({ turn: z.number().int(), quote: z.string() })),
});

const storedScoresSchema = z.record(z.string(), z.number());

/** A completed attempt joined with its rep + agent, as the profile needs it. */
type AttemptWithRep = {
  repId: string;
  criterionBands: unknown;
  styleProfile: unknown;
  internalScores: unknown;
  rep: {
    slug: string;
    title: string;
    agents: { name: string; unlockPaths: unknown }[];
  };
};

function toProfileInput(a: AttemptWithRep): ProfileAttemptInput | null {
  const bands = storedBandsSchema.safeParse(a.criterionBands);
  const style = storedStyleSchema.safeParse(a.styleProfile);
  if (!bands.success || !style.success) return null;
  const scores = storedScoresSchema.safeParse(a.internalScores);
  const agent = a.rep.agents[0];
  const unlockPaths: UnlockPath[] = z
    .array(unlockPathSchema)
    .catch([])
    .parse(agent?.unlockPaths ?? []);
  return {
    repSlug: a.rep.slug,
    repTitle: a.rep.title,
    counterpartType: primaryUnlockPath(unlockPaths),
    counterpartName: agent?.name ?? "the counterpart",
    criterionBands: bands.data,
    style: style.data,
    internalScores: scores.success ? scores.data : {},
    };
}

/** Latest completed attempt per rep, mapped to profile inputs. */
export async function assembleProfileInputs(
  attempts: AttemptWithRep[],
): Promise<ProfileAttemptInput[]> {
  const inputs: ProfileAttemptInput[] = [];
  for (const a of attempts) {
    const input = toProfileInput(a);
    if (input) inputs.push(input);
  }
  return inputs;
}

/**
 * Recompute and upsert the running UserProfile aggregate. Called on EVERY
 * completed attempt, not only assessments (build plan §4.3).
 */
export async function updateUserProfile(userId: string): Promise<void> {
  const attempts = await latestCompletedPerRep(userId);
  const inputs = await assembleProfileInputs(attempts);
  if (inputs.length === 0) return;
  const profile = buildPMProfile(inputs);
  await prisma.userProfile.upsert({
    where: { userId },
    create: {
      userId,
      styleAggregate: JSON.parse(JSON.stringify(profile.styleFingerprint)),
      competencyAggregate: JSON.parse(JSON.stringify(profile.competencyMatrix)),
      attemptsGraded: inputs.length,
    },
    update: {
      styleAggregate: JSON.parse(JSON.stringify(profile.styleFingerprint)),
      competencyAggregate: JSON.parse(JSON.stringify(profile.competencyMatrix)),
      attemptsGraded: inputs.length,
    },
  });
}

/** Fetch the user's latest COMPLETED attempt per rep, with rep + agent. */
async function latestCompletedPerRep(userId: string): Promise<AttemptWithRep[]> {
  const rows = await prisma.repAttempt.findMany({
    where: { userId, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    select: {
      repId: true,
      criterionBands: true,
      styleProfile: true,
      internalScores: true,
      rep: {
        select: {
          slug: true,
          title: true,
          agents: { select: { name: true, unlockPaths: true } },
        },
      },
    },
  });
  const seen = new Set<string>();
  const latest: AttemptWithRep[] = [];
  for (const r of rows) {
    if (seen.has(r.repId)) continue;
    seen.add(r.repId);
    latest.push(r);
  }
  return latest;
}

/**
 * If every rep in the assessment now has a completed attempt, build the profile,
 * store it, and mark the assessment COMPLETED. Idempotent.
 */
export async function maybeCompleteAssessment(assessmentId: string): Promise<void> {
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { id: true, userId: true, status: true, repSlugs: true },
  });
  if (!assessment || assessment.status !== "IN_PROGRESS") return;

  const slugs = z.array(z.string()).catch([]).parse(assessment.repSlugs);

  // Completed attempts tied to THIS assessment, joined with rep + agent.
  const attempts = await prisma.repAttempt.findMany({
    where: { assessmentId, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    select: {
      repId: true,
      criterionBands: true,
      styleProfile: true,
      internalScores: true,
      rep: {
        select: {
          slug: true,
          title: true,
          agents: { select: { name: true, unlockPaths: true } },
        },
      },
    },
  });

  const completedSlugs = new Set(attempts.map((a) => a.rep.slug));
  if (!slugs.every((s) => completedSlugs.has(s))) return; // not all done yet

  // Latest per rep, in the assessment's canonical order.
  const seen = new Set<string>();
  const ordered: AttemptWithRep[] = [];
  for (const slug of slugs) {
    const a = attempts.find((x) => x.rep.slug === slug && !seen.has(x.repId));
    if (a) {
      seen.add(a.repId);
      ordered.push(a);
    }
  }

  const inputs = await assembleProfileInputs(ordered);
  const profile: PMProfile = buildPMProfile(inputs);

  await prisma.assessment.update({
    where: { id: assessmentId },
    data: {
      status: "COMPLETED",
      profile: JSON.parse(JSON.stringify(profile)),
      completedAt: new Date(),
    },
  });
  logEvent("assessment_completed", assessment.userId, { assessmentId });
}
