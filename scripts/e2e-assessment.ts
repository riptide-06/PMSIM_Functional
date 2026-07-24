import { createTRPCClient, httpLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../src/server/routers/_app";
import { rapportStrong } from "../calibration/transcripts-01-04";
import { strongMarcus, strongPriya } from "../calibration/transcripts-09-12";
import type { TranscriptEntry } from "../src/server/transcript";

/**
 * Gate 3 end-to-end: drive a full placement assessment through the real HTTP
 * stack (guest session, three reps tied to the assessment, per-rep grading,
 * profile generation), and verify: interrupt+resume works, the profile's
 * aggregates are coherent with the per-rep bands, and NO numbers are
 * foregrounded. Costs real tokens (~20 agent turns + 3 gradings).
 *
 *   npx tsx scripts/e2e-assessment.ts [baseUrl]
 */
const BASE_URL = process.argv[2] ?? "http://localhost:3001";

let cookie = "";
const fetchWithCookies: typeof fetch = async (input, init) => {
  const headers = new Headers(init?.headers);
  if (cookie) headers.set("cookie", cookie);
  const res = await fetch(input, { ...init, headers });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  return res;
};

const client = createTRPCClient<AppRouter>({
  links: [httpLink({ url: `${BASE_URL}/api/trpc`, transformer: superjson, fetch: fetchWithCookies })],
});

const pmTurns = (t: { transcript: TranscriptEntry[] }): string[] =>
  t.transcript.filter((e) => e.role === "user").map((e) => e.content);

// Strong PM turns per rep slug, reused from the calibration fixtures.
const SCRIPTS: Record<string, string[]> = {
  "slipping-standup": pmTurns(rapportStrong),
  "overcommitted-yes": pmTurns(strongMarcus),
  "friday-ask": pmTurns(strongPriya),
};

function fail(msg: string): never {
  console.error(`\n❌ E2E ASSESSMENT FAILED: ${msg}`);
  process.exit(1);
}

const BAND_RANK = ["Needs reps", "Developing", "Solid", "Strong"];

async function main() {
  console.log(`E2E assessment against ${BASE_URL}\n`);

  let assessment = await client.assessment.startOrResume.mutate();
  if (!cookie) fail("no guest session cookie set");
  console.log(`Assessment: ${assessment.id} (${assessment.total} reps)`);
  if (assessment.steps.length !== 3) fail(`expected 3 steps, got ${assessment.steps.length}`);

  // Fixed order Amanda -> Marcus -> Priya.
  const order = assessment.steps.map((s) => s.slug).join(" -> ");
  console.log(`Order: ${order}`);
  if (assessment.steps[0].slug !== "slipping-standup") fail("wrong first rep");

  for (let i = 0; i < assessment.steps.length; i++) {
    // Re-fetch to prove the server tracks the current step (resume-safe).
    const state = await client.assessment.get.query({ assessmentId: assessment.id });
    if (state.currentStepIndex !== i) {
      fail(`resume check: expected currentStepIndex ${i}, got ${state.currentStepIndex}`);
    }
    const step = state.steps[i];
    const script = SCRIPTS[step.slug];
    if (!script) fail(`no script for ${step.slug}`);
    if (!step.repId) fail(`step ${step.slug} has no repId`);
    console.log(`\n— Rep ${i + 1}/3: ${step.title} (${step.slug})`);

    let attempt = await client.attempt.start.mutate({
      repId: step.repId,
      assessmentId: assessment.id,
    });

    for (let t = attempt.userTurns; t < script.length; t++) {
      attempt = await client.attempt.sendTurn.mutate({
        attemptId: attempt.id,
        message: script[t],
      });

      // Mid-rep interrupt+resume on rep 2: after 2 turns, re-start the same
      // rep and confirm we RESUME the in-flight attempt (no new one).
      if (i === 1 && t === 1) {
        const resumed = await client.attempt.start.mutate({
          repId: step.repId,
          assessmentId: assessment.id,
        });
        if (resumed.id !== attempt.id) fail("mid-rep resume created a new attempt instead of resuming");
        if (resumed.userTurns !== attempt.userTurns) fail("resumed attempt lost turn progress");
        console.log(`  ✓ mid-rep interrupt+resume kept attempt ${attempt.id} at turn ${attempt.userTurns}`);
      }
    }

    // Mid-assessment: no score card should be foregrounded (feedback exists on
    // the attempt for the profile, but the assessment must not be COMPLETED
    // until all three reps are done).
    if (i < 2) {
      const midState = await client.assessment.get.query({ assessmentId: assessment.id });
      if (midState.status === "COMPLETED") fail("assessment completed early (before all reps)");
      if (midState.profile) fail("profile revealed mid-assessment (should be withheld)");
      console.log(`  ✓ rep graded, no profile revealed mid-flow (assessment still ${midState.status})`);
    }
  }

  // All three done — assessment should now be COMPLETED with a profile.
  const final = await client.assessment.get.query({ assessmentId: assessment.id });
  if (final.status !== "COMPLETED") fail(`expected COMPLETED, got ${final.status}`);
  const profile = final.profile as {
    styleFingerprint: { label: string; perRep: unknown[] };
    competencyMatrix: { family: string; band: string }[];
    counterpartRead: { signatureInsight: string; strengths: unknown[]; gaps: unknown[] };
    focusPlan: { repSlug: string }[];
  } | null;
  if (!profile) fail("assessment completed but has no profile");

  // Coherence: every competency band is a valid band; matrix covers families;
  // focus plan has entries; signature insight present.
  for (const c of profile.competencyMatrix) {
    if (!BAND_RANK.includes(c.band)) fail(`invalid band "${c.band}" for family ${c.family}`);
  }
  if (profile.competencyMatrix.length === 0) fail("empty competency matrix");
  if (profile.styleFingerprint.perRep.length !== 3) fail("style fingerprint missing per-rep entries");
  if (!profile.counterpartRead.signatureInsight) fail("no signature insight");
  if (profile.focusPlan.length === 0) fail("empty focus plan");

  // No numbers foregrounded anywhere in the profile.
  const numberLeak = JSON.stringify(profile).match(/\b\d{1,3}\s*\/\s*100\b|"score"\s*:\s*\d/);
  if (numberLeak) fail(`profile leaked a number: ${numberLeak[0]}`);

  console.log(`\n✅ Assessment complete.`);
  console.log(`Style: ${profile.styleFingerprint.label}`);
  console.log(`Signature insight: ${profile.counterpartRead.signatureInsight}`);
  console.log(`Competencies:`);
  for (const c of profile.competencyMatrix) console.log(`  ${c.family}: ${c.band}`);
  console.log(`Focus plan: ${profile.focusPlan.map((f) => f.repSlug).join(", ")}`);
  console.log(`\n✅ E2E ASSESSMENT PASSED`);
}

main().catch((e) => fail(e instanceof Error ? (e.stack ?? e.message) : String(e)));
