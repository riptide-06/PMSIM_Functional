import "dotenv/config";
import { appRouter } from "../src/server/routers/_app";
import { prisma } from "../src/server/db";
import { ledger } from "../src/server/cost";
import { rapportStrong } from "../calibration/transcripts-01-04";
import { strongMarcus, strongPriya } from "../calibration/transcripts-09-12";
import type { TranscriptEntry } from "../src/server/transcript";

/**
 * Gate 3 verification WITHOUT the HTTP dev server — drives the real tRPC router
 * via createCaller with a fresh Prisma client (avoids the stale-client-in-a-
 * long-running-dev-server gotcha). Exercises the actual assessment procedures:
 * startOrResume, attempt.start(assessmentId), sendTurn (grades on budget),
 * resume mid-rep, and profile generation. Costs real tokens (~20 agent + 3 grades).
 *
 *   npx tsx scripts/gate3-assessment.ts
 */

const pmTurns = (t: { transcript: TranscriptEntry[] }): string[] =>
  t.transcript.filter((e) => e.role === "user").map((e) => e.content);

const SCRIPTS: Record<string, string[]> = {
  "slipping-standup": pmTurns(rapportStrong),
  "overcommitted-yes": pmTurns(strongMarcus),
  "friday-ask": pmTurns(strongPriya),
};

const BANDS = ["Needs reps", "Developing", "Solid", "Strong"];

function fail(msg: string): never {
  console.error(`\n❌ GATE 3 FAILED: ${msg}`);
  process.exit(1);
}

async function main() {
  console.log("Gate 3 — assessment via real router (fresh client, no HTTP)\n");
  ledger.reset();

  // A guest user; pass its id in the context so ensureUserProcedure skips the
  // cookie path (which needs a request context we don't have here).
  const user = await prisma.user.create({ data: { isGuest: true } });
  const caller = appRouter.createCaller({ prisma, userId: user.id });

  const assessment = await caller.assessment.startOrResume();
  console.log(`Assessment ${assessment.id} — ${assessment.steps.map((s) => s.slug).join(" -> ")}`);
  if (assessment.steps.length !== 3) fail(`expected 3 steps, got ${assessment.steps.length}`);
  if (assessment.steps[0].slug !== "slipping-standup") fail("wrong first rep (order not fixed)");

  for (let i = 0; i < 3; i++) {
    // Resume-safety: a fresh read must report the correct current step.
    const state = await caller.assessment.get({ assessmentId: assessment.id });
    if (state.currentStepIndex !== i) fail(`resume: expected step ${i}, got ${state.currentStepIndex}`);
    const step = state.steps[i];
    if (!step.repId) fail(`step ${step.slug} missing repId`);
    const script = SCRIPTS[step.slug];
    console.log(`\n— Rep ${i + 1}/3: ${step.title}`);

    let attempt = await caller.attempt.start({ repId: step.repId, assessmentId: assessment.id });
    for (let t = attempt.userTurns; t < script.length; t++) {
      attempt = await caller.attempt.sendTurn({ attemptId: attempt.id, message: script[t] });

      // Mid-rep interrupt+resume on rep 2.
      if (i === 1 && t === 1) {
        const resumed = await caller.attempt.start({ repId: step.repId, assessmentId: assessment.id });
        if (resumed.id !== attempt.id) fail("mid-rep resume created a new attempt");
        if (resumed.userTurns !== attempt.userTurns) fail("resume lost turn progress");
        console.log(`  ✓ mid-rep interrupt+resume kept attempt at turn ${attempt.userTurns}`);
      }
    }

    if (i < 2) {
      const mid = await caller.assessment.get({ assessmentId: assessment.id });
      if (mid.status === "COMPLETED") fail("assessment completed before all reps");
      if (mid.profile) fail("profile revealed mid-assessment");
      console.log(`  ✓ rep graded; no profile revealed mid-flow (status ${mid.status})`);
    }
  }

  const final = await caller.assessment.get({ assessmentId: assessment.id });
  if (final.status !== "COMPLETED") fail(`expected COMPLETED, got ${final.status}`);
  const profile = final.profile as {
    styleFingerprint: { label: string; perRep: unknown[] };
    competencyMatrix: { family: string; band: string }[];
    counterpartRead: { signatureInsight: string };
    focusPlan: { repSlug: string }[];
  } | null;
  if (!profile) fail("no profile generated");

  for (const c of profile.competencyMatrix) {
    if (!BANDS.includes(c.band)) fail(`invalid band "${c.band}" for ${c.family}`);
  }
  if (profile.competencyMatrix.length === 0) fail("empty competency matrix");
  if (profile.styleFingerprint.perRep.length !== 3) fail("style fingerprint missing per-rep entries");
  if (!profile.counterpartRead.signatureInsight) fail("no signature insight");
  if (profile.focusPlan.length === 0) fail("empty focus plan");

  const numLeak = JSON.stringify(profile).match(/\b\d{1,3}\s*\/\s*100\b|"score"\s*:\s*\d/);
  if (numLeak) fail(`profile leaked a number: ${numLeak[0]}`);

  // Aggregate coherence: the UserProfile aggregate updated on every attempt
  // should exist and cover the same families.
  const up = await prisma.userProfile.findUnique({ where: { userId: user.id } });
  if (!up) fail("UserProfile aggregate was not created");

  console.log(`\n✅ Assessment complete.`);
  console.log(`Style: ${profile.styleFingerprint.label}`);
  console.log(`Signature insight: ${profile.counterpartRead.signatureInsight}`);
  for (const c of profile.competencyMatrix) console.log(`  ${c.family}: ${c.band}`);
  console.log(`Focus plan: ${profile.focusPlan.map((f) => f.repSlug).join(", ")}`);
  ledger.printSummary("Gate 3 cost");
  console.log(`\n✅ GATE 3 PASSED`);
  await prisma.$disconnect();
}

main().catch((e) => fail(e instanceof Error ? (e.stack ?? e.message) : String(e)));
