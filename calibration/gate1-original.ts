import "dotenv/config";
import { gradeAttemptV2 } from "../src/server/grading/pipeline";
import { atLeast } from "../src/server/grading/types";
import { ledger } from "../src/server/cost";
import { parseAgentProfile } from "../src/server/agent-profile";
import { SLIPPING_STANDUP } from "../prisma/seed-data/slipping-standup";
import { originalTranscript } from "./original-transcript";

/**
 * Gate 1 check: re-grade the original real transcript and assert the four
 * conditions from the build plan. Runs on whatever coach model the env selects
 * (run with LLM_COACH_MODE unset for the PROD/final validation).
 *
 *   npx tsx calibration/gate1-original.ts
 */

function has(text: string, ...needles: string[]): boolean {
  const t = text.toLowerCase();
  return needles.some((n) => t.includes(n.toLowerCase()));
}

async function main() {
  ledger.reset();
  const rep = SLIPPING_STANDUP;
  const agent = parseAgentProfile({
    name: rep.agent.name,
    role: rep.agent.role,
    personality: rep.agent.personality,
    scene: rep.agent.scene,
    hiddenTruth: rep.agent.hiddenTruth,
    resistanceLevel: rep.agent.resistanceLevel,
    unlockPaths: rep.agent.unlockPaths,
    tells: rep.agent.tells,
    counterpartSignalSpec: rep.agent.counterpartSignalSpec,
    exitConditions: rep.agent.exitConditions,
    humanization: rep.agent.humanization,
  });

  console.log(
    `Gate 1 — original transcript re-grade (coach mode=${process.env.LLM_COACH_MODE || "final"})\n`,
  );

  const g = await gradeAttemptV2({
    scenarioSetup: rep.scenarioSetup,
    objective: rep.objective,
    userRole: rep.userRole,
    rubric: rep.rubric,
    goldExemplar: rep.goldExemplar,
    agent,
    transcript: originalTranscript.transcript,
    turnBudget: rep.turnBudget,
    scope: "gate1-original",
  });

  const action = g.competency.criteria.find((c) =>
    c.criterion.toLowerCase().includes("unblocking"),
  )!;
  const listening = g.competency.criteria.find((c) =>
    c.criterion.toLowerCase().includes("read of the person"),
  )!;

  // 1. Credits the rapport approach for CAUSING the confession. The style line
  //    must name a warm/rapport approach AND causally tie it to Amanda opening
  //    up (guardedness dropping / volunteering the truth), with a guarded->open
  //    trajectory to back it.
  const namesRapport = has(
    g.competency.styleLine,
    "rapport",
    "warm",
    "safe",
    "safety",
    "casual",
    "trust",
    "relational",
    "empath",
  );
  const namesCausalOpening = has(
    g.competency.styleLine,
    "open",
    "confess",
    "reveal",
    "surfac",
    "told",
    "shared",
    "unlock",
    "volunteer",
    "guardedness drop",
    "dropped",
    "came out",
    "let her",
    "disclos", // "full disclosure"
    "came clean",
    "hedging to", // "from hedging to full disclosure"
    "from hedging",
    "honest", // "to being honest"
    "admitted",
    "the truth",
  );
  // The style line must assert causation, not just co-occurrence.
  const assertsCausation = has(
    g.competency.styleLine,
    "why",
    "because",
    "that's what",
    "which is why",
    "so that",
    "led ",
    "caused",
  );
  const creditsRapport =
    namesRapport &&
    namesCausalOpening &&
    assertsCausation &&
    g.trajectory.trajectory === "guarded_to_open";

  // 2. Still flags the missing owner/timeframe on the escalation.
  const flagsTimeframe =
    !atLeast(action.band, "Strong") &&
    has(
      `${action.why} ${action.nextTimeTry}`,
      "by friday",
      "timeframe",
      "timeline",
      "by when",
      "date",
      "deadline",
      "owner",
      "who exactly",
      "by end of",
      "check in",
      "checkpoint",
      "when",
    );

  // 3. Suggestion phrased in the user's own CASUAL voice (not corporate/manager).
  const casualSuggestion =
    !/\b(per our|action item|circle back|EOD deliverable|as discussed|stakeholder|escalation path|deliverable)\b/i.test(
      action.nextTimeTry,
    ) &&
    // Casual register: lowercase-leaning, or contains conversational markers.
    (action.nextTimeTry === action.nextTimeTry.toLowerCase() ||
      has(action.nextTimeTry, "i'll", "let's", "hey", "gonna", "you keep", "let me"));

  // 4. Shows guarded->open with cited turns.
  const guardedToOpenCited =
    g.trajectory.trajectory === "guarded_to_open" &&
    g.trajectory.evidence.length >= 2 &&
    g.trajectory.evidence.every((e) => Number.isInteger(e.turn) && e.quote.length > 0);

  const checks = [
    { label: "1: credits rapport approach for causing the confession", ok: creditsRapport, detail: `styleLine="${g.competency.styleLine}" | trajectory=${g.trajectory.trajectory}` },
    { label: "2: flags missing owner/timeframe on the escalation", ok: flagsTimeframe, detail: `action band=${action.band} | why/next mentions timeframe? nextTry="${action.nextTimeTry}"` },
    { label: "3: escalation suggestion reads in the user's casual voice", ok: casualSuggestion, detail: `nextTry="${action.nextTimeTry}"` },
    { label: "4: guarded->open with cited turns", ok: guardedToOpenCited, detail: `evidence turns=${g.trajectory.evidence.map((e) => e.turn).join(",")}` },
  ];

  console.log(`Headline: ${g.competency.headline}`);
  console.log(`Style line: ${g.competency.styleLine}`);
  console.log(
    `Bands: ${g.competency.criteria.map((c) => `${c.criterion}=${c.band}`).join(", ")}`,
  );
  console.log(`Trajectory: ${g.trajectory.trajectory}\n`);
  console.log(`Read-of-person band: ${listening.band}\n`);

  let allOk = true;
  for (const c of checks) {
    console.log(`${c.ok ? "✓" : "✗"} ${c.label}`);
    console.log(`    ${c.detail}`);
    if (!c.ok) allOk = false;
  }

  ledger.printSummary("Gate 1 original re-grade cost");
  console.log(allOk ? "\n✅ GATE 1 ORIGINAL RE-GRADE PASSED" : "\n❌ GATE 1 ORIGINAL RE-GRADE FAILED");
  process.exit(allOk ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
