import "dotenv/config";
import { appRouter } from "../src/server/routers/_app";
import { prisma } from "../src/server/db";
import {
  computeStreak,
  dailyRepIndex,
  dayKey,
  recordRepForStreak,
} from "../src/server/retention";

/**
 * Gate 4 verification (no LLM calls). Covers: deterministic daily rep, streak
 * increment across two simulated days (fake clock), cohort roster with 3 seeded
 * users, and telemetry events landing in the table. Creates test rows and
 * deletes them at the end.
 *
 *   npx tsx scripts/gate4-retention.ts
 */

function fail(msg: string): never {
  console.error(`\n❌ GATE 4 FAILED: ${msg}`);
  process.exit(1);
}
function ok(msg: string) {
  console.log(`✓ ${msg}`);
}

async function main() {
  console.log("Gate 4 — retention + cohort (no LLM)\n");
  const createdUserIds: string[] = [];

  // 1. Deterministic date-seeded daily rep.
  const idxA = dailyRepIndex("2026-07-24", 3);
  const idxA2 = dailyRepIndex("2026-07-24", 3);
  const idxB = dailyRepIndex("2026-07-25", 3);
  if (idxA !== idxA2) fail("daily rep not deterministic for the same day");
  if (idxA < 0 || idxA > 2) fail("daily rep index out of range");
  // Rotates: over 3 consecutive days with 3 reps, all indices should appear.
  const week = ["2026-07-24", "2026-07-25", "2026-07-26"].map((k) => dailyRepIndex(k, 3));
  if (new Set(week).size !== 3) fail(`daily rep does not rotate across days: ${week}`);
  ok(`daily rep deterministic + rotating (${week.join(",")}); today=${dailyRepIndex(dayKey(new Date()), 3)}`);

  // 2. Streak across two simulated days (fake clock).
  const streakUser = await prisma.user.create({ data: { isGuest: true } });
  createdUserIds.push(streakUser.id);
  const day1 = new Date("2026-03-10T18:00:00Z");
  const day2 = new Date("2026-03-11T18:00:00Z");
  const day2Again = new Date("2026-03-11T23:00:00Z");
  const day4 = new Date("2026-03-13T18:00:00Z"); // a gap

  let s = await recordRepForStreak(streakUser.id, day1);
  if (s.streakCount !== 1) fail(`day1 streak should be 1, got ${s.streakCount}`);
  s = await recordRepForStreak(streakUser.id, day2);
  if (s.streakCount !== 2) fail(`day2 streak should be 2, got ${s.streakCount}`);
  if (!s.incremented) fail("day2 should have incremented");
  s = await recordRepForStreak(streakUser.id, day2Again);
  if (s.streakCount !== 2) fail(`same-day repeat should stay 2, got ${s.streakCount}`);
  if (s.incremented) fail("same-day repeat should not increment");
  s = await recordRepForStreak(streakUser.id, day4);
  if (s.streakCount !== 1) fail(`gap should reset streak to 1, got ${s.streakCount}`);
  if (s.longestStreak !== 2) fail(`longest streak should be 2, got ${s.longestStreak}`);
  ok("streak: day1=1, day2=2, same-day no-op, gap resets to 1, longest=2");

  // Pure computeStreak edge cases.
  const first = computeStreak({ streakCount: 0, longestStreak: 0, lastRepDay: null }, "2026-01-01");
  if (first.streakCount !== 1) fail("first-ever rep should start streak at 1");
  ok("computeStreak: first-ever rep starts at 1");

  // 3. Cohort roster with 3 seeded users.
  const cohort = await prisma.cohort.findUnique({ where: { code: "pmc-ucsc" } });
  if (!cohort) fail("pmc-ucsc cohort not seeded — run npm run db:seed");
  const rep = await prisma.rep.findFirst({ select: { id: true } });
  if (!rep) fail("no reps seeded");

  const testMembers = [
    { name: "Ada L.", streak: 5, reps: 3 },
    { name: "Grace H.", streak: 2, reps: 1 },
    { name: "Alan T.", streak: 0, reps: 2 },
  ];
  for (const m of testMembers) {
    const u = await prisma.user.create({
      data: {
        isGuest: true,
        cohortCode: "pmc-ucsc",
        displayName: m.name,
        streakCount: m.streak,
      },
    });
    createdUserIds.push(u.id);
    // Completed attempts (inserted directly — no grading needed for the roster).
    for (let i = 0; i < m.reps; i++) {
      await prisma.repAttempt.create({
        data: { userId: u.id, repId: rep.id, status: "COMPLETED", completedAt: new Date() },
      });
    }
    await prisma.userProfile.create({
      data: {
        userId: u.id,
        competencyAggregate: [
          { family: "discovery", band: "Strong" },
          { family: "listening", band: "Solid" },
          { family: "action", band: "Developing" },
        ],
      },
    });
  }

  const caller = appRouter.createCaller({ prisma, userId: null });
  const roster = await caller.cohort.get({ code: "pmc-ucsc" });
  const seededNames = new Set(testMembers.map((m) => m.name));
  const seen = roster.members.filter((m) => seededNames.has(m.displayName));
  if (seen.length !== 3) fail(`expected 3 seeded members on roster, got ${seen.length}`);
  // Ordered by reps completed (Ada 3 >= Alan 2 >= Grace 1 among the seeded set).
  const seenOrder = roster.members.filter((m) => seededNames.has(m.displayName)).map((m) => m.repsCompleted);
  for (let i = 1; i < seenOrder.length; i++) {
    if (seenOrder[i] > seenOrder[i - 1]) fail(`roster not ordered by reps completed: ${seenOrder}`);
  }
  // No numeric scores anywhere in the roster payload.
  const numLeak = JSON.stringify(roster).match(/\b\d{1,3}\s*\/\s*100\b|"score"\s*:\s*\d/);
  if (numLeak) fail(`cohort roster leaked a number: ${numLeak[0]}`);
  if (!seen.every((m) => m.headlineBands.length > 0)) fail("seeded members missing headline bands");
  ok(`cohort roster shows 3 seeded members, ordered by reps, headline bands present, no numbers`);

  // 4. Telemetry lands. Trigger via the router (assessment_started), then read.
  const telUser = await prisma.user.create({ data: { isGuest: true } });
  createdUserIds.push(telUser.id);
  const telCaller = appRouter.createCaller({ prisma, userId: telUser.id });
  await telCaller.assessment.startOrResume();
  // logEvent is fire-and-forget; poll briefly.
  let events: { name: string }[] = [];
  for (let i = 0; i < 10; i++) {
    events = await prisma.telemetryEvent.findMany({ where: { userId: telUser.id }, select: { name: true } });
    if (events.some((e) => e.name === "assessment_started")) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!events.some((e) => e.name === "assessment_started")) {
    fail("assessment_started telemetry event did not land");
  }
  ok(`telemetry lands: ${events.map((e) => e.name).join(", ")}`);

  // Cleanup.
  await prisma.repAttempt.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.userProfile.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.assessment.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.telemetryEvent.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  ok("test rows cleaned up");

  console.log("\n✅ GATE 4 PASSED");
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
