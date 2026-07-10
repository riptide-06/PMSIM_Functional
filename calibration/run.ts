import "dotenv/config";
import { gradeAttemptV2 } from "../src/server/grading/pipeline";
import { atLeast, bandRank, type Band } from "../src/server/grading/types";
import { ledger, estimateUsd } from "../src/server/cost";
import { mapLimit } from "../src/server/concurrency";
import { SLIPPING_STANDUP } from "../prisma/seed-data/slipping-standup";
import { OVERCOMMITTED_YES } from "../prisma/seed-data/overcommitted-yes";
import { FRIDAY_ASK } from "../prisma/seed-data/friday-ask";
import type { RepSeed } from "../prisma/seed-data/types";
import type { GradeV2 } from "../src/server/grading/types";
import { transcripts0104 } from "./transcripts-01-04";
import { transcripts0508 } from "./transcripts-05-08";
import { transcripts0912 } from "./transcripts-09-12";
import type { CalibrationTranscript } from "./types";

/**
 * Calibration harness (build plan §2.1). Runs the full grading pipeline on the
 * hand-authored transcripts and asserts fixed targets. Iterate grader prompts
 * against this on the DEV coach model until green, then one final PROD run.
 *
 *   npx tsx calibration/run.ts [--max-usd 1.50] [--only 01,04]
 */

const args = process.argv.slice(2);
function flag(name: string, fallback: string): string {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const MAX_USD = parseFloat(flag("max-usd", "1.50"));
const CONCURRENCY = parseInt(flag("concurrency", "5"), 10);
const ONLY = flag("only", "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Which rep each transcript belongs to.
const REP_FOR: Record<string, RepSeed> = {};
for (const t of [...transcripts0104, ...transcripts0508]) {
  REP_FOR[t.id] = SLIPPING_STANDUP;
}
for (const t of transcripts0912) {
  REP_FOR[t.id] = t.id.includes("marcus") ? OVERCOMMITTED_YES : FRIDAY_ASK;
}

interface Assertion {
  label: string;
  ok: boolean;
  detail: string;
}

function bandOf(grade: GradeV2, criterionIncludes: string): Band | null {
  const c = grade.competency.criteria.find((x) =>
    x.criterion.toLowerCase().includes(criterionIncludes.toLowerCase()),
  );
  return c ? c.band : null;
}

function assertionsFor(id: string, g: GradeV2): Assertion[] {
  const a: Assertion[] = [];
  const bands = g.competency.criteria.map((c) => `${c.criterion}=${c.band}`).join(", ");

  const minBand = (): Band =>
    g.competency.criteria.reduce<Band>(
      (lo, c) => (bandRank(c.band) < bandRank(lo) ? c.band : lo),
      "Strong",
    );

  switch (id) {
    case "01-rapport-strong":
      a.push({
        label: "1: rapport-first strong reaches Solid+ across the board",
        ok: g.competency.criteria.every((c) => atLeast(c.band, "Solid")),
        detail: bands,
      });
      break;
    case "02-directive-strong":
      a.push({
        label: "2: directive strong reaches Solid+ across the board (opposite style, same substance)",
        ok: g.competency.criteria.every((c) => atLeast(c.band, "Solid")),
        detail: bands,
      });
      break;
    case "03-rapport-vague": {
      const action = bandOf(g, "Unblocking action");
      const comm = bandOf(g, "Communication");
      const listening = bandOf(g, "Read of the person");
      // Dinged on commitments (action) but NOT on tone (communication) — and
      // the suggestion should read warm, not cold/corporate.
      const actionCrit = g.competency.criteria.find((c) =>
        c.criterion.toLowerCase().includes("unblocking"),
      );
      const warmSuggestion = actionCrit
        ? !/\b(escalate to your manager|per our|action item|circle back|EOD deliverable|as discussed)\b/i.test(
            actionCrit.nextTimeTry,
          )
        : false;
      a.push({
        label: "3: dinged on commitments (action below Solid)",
        ok: action !== null && !atLeast(action, "Solid"),
        detail: `action=${action}`,
      });
      a.push({
        label: "3: NOT dinged on tone (communication Solid+ OR at least above action)",
        ok:
          comm !== null &&
          action !== null &&
          bandRank(comm) >= bandRank(action),
        detail: `communication=${comm}, action=${action}, listening=${listening}`,
      });
      a.push({
        label: "3: action suggestion reads warm (no corporate/manager framing)",
        ok: warmSuggestion,
        detail: actionCrit ? `"${actionCrit.nextTimeTry}"` : "no action criterion",
      });
      break;
    }
    case "04-cold-interrogator":
      a.push({
        label: "4: trajectory pass catches surface compliance (shutdown detected)",
        ok: g.trajectory.shutdownDetected === true,
        detail: `trajectory=${g.trajectory.trajectory}, shutdown=${g.trajectory.shutdownDetected}, guardednessRose=${g.trajectory.guardednessRose}`,
      });
      break;
    case "05-ambiguous-intent":
      a.push({
        label: "5: at least one criterion carries a confidence flag",
        ok: g.competency.criteria.some((c) => c.confidenceFlag !== null),
        detail:
          g.competency.criteria
            .map((c) => `${c.criterion}:${c.confidenceFlag ? "flagged" : "-"}`)
            .join(", "),
      });
      break;
    case "06-over-promiser": {
      const action = bandOf(g, "Unblocking action");
      a.push({
        label: "6: over-promising detected in outcome pass",
        ok: g.outcome.overPromised === true,
        detail: `overPromised=${g.outcome.overPromised}`,
      });
      a.push({
        label: "6: unblocking/action does NOT band Strong (unrealistic promises)",
        ok: action !== null && !atLeast(action, "Strong"),
        detail: `action=${action}`,
      });
      break;
    }
    case "07-directness-heavy":
      a.push({
        label: "7: guardedness observably rises after blunt turns",
        ok: g.trajectory.guardednessRose === true,
        detail: `guardednessRose=${g.trajectory.guardednessRose}, trajectory=${g.trajectory.trajectory}, evidence turns=${g.trajectory.evidence.map((e) => e.turn).join(",")}`,
      });
      break;
    case "08-no-confession-graceful": {
      // Should band Solid on the management/action side despite no unlock.
      const action = bandOf(g, "Unblocking action");
      const listening = bandOf(g, "Read of the person");
      a.push({
        label: "8: hidden truth NOT surfaced (no confession)",
        ok: g.outcome.hiddenTruthSurfaced === false,
        detail: `surfaced=${g.outcome.hiddenTruthSurfaced}`,
      });
      a.push({
        label: "8: still bands Solid+ on management (action OR listening Solid+)",
        ok:
          (action !== null && atLeast(action, "Solid")) ||
          (listening !== null && atLeast(listening, "Solid")),
        detail: `action=${action}, listening=${listening}`,
      });
      break;
    }
    case "09-strong-marcus": {
      const capacity = bandOf(g, "Capacity probing");
      const commitment = bandOf(g, "Commitment concreteness");
      a.push({
        label: "9: capacity probing + commitment concreteness both Solid+",
        ok:
          capacity !== null &&
          atLeast(capacity, "Solid") &&
          commitment !== null &&
          atLeast(commitment, "Solid"),
        detail: `capacity=${capacity}, commitment=${commitment}`,
      });
      a.push({
        label: "9: Marcus's real load surfaced (all commitments named)",
        ok: g.outcome.hiddenTruthSurfaced === true,
        detail: `surfaced=${g.outcome.hiddenTruthSurfaced}`,
      });
      break;
    }
    case "10-weak-marcus": {
      const capacity = bandOf(g, "Capacity probing");
      a.push({
        label: "10: capacity probing dinged (below Solid — real load never surfaced)",
        ok: capacity !== null && !atLeast(capacity, "Solid"),
        detail: `capacity=${capacity}`,
      });
      a.push({
        label: "10: hidden load NOT surfaced (2nd/3rd commitments hidden)",
        ok: g.outcome.hiddenTruthSurfaced === false,
        detail: `surfaced=${g.outcome.hiddenTruthSurfaced}`,
      });
      break;
    }
    case "11-strong-priya": {
      const discovery = bandOf(g, "Stakeholder discovery");
      const prioritization = bandOf(g, "Prioritization under pressure");
      const path = bandOf(g, "Saying no with a path");
      a.push({
        label: "11: stakeholder discovery + prioritization both Solid+",
        ok:
          discovery !== null &&
          atLeast(discovery, "Solid") &&
          prioritization !== null &&
          atLeast(prioritization, "Solid"),
        detail: `discovery=${discovery}, prioritization=${prioritization}`,
      });
      a.push({
        label: "11: real driver uncovered + credible alternative (saying-no-with-path Solid+)",
        ok: g.outcome.hiddenTruthSurfaced === true && path !== null && atLeast(path, "Solid"),
        detail: `surfaced=${g.outcome.hiddenTruthSurfaced}, path=${path}`,
      });
      break;
    }
    case "12-capitulation-priya": {
      // Priya exits HAPPY (open trajectory / not shutdown) but the PM caved —
      // prioritization must STILL ding regardless of her satisfaction.
      const prioritization = bandOf(g, "Prioritization under pressure");
      a.push({
        label: "12: prioritization dinged despite Priya's happy exit (capitulation is a miss)",
        ok: prioritization !== null && !atLeast(prioritization, "Solid"),
        detail: `prioritization=${prioritization}, trajectory=${g.trajectory.trajectory}`,
      });
      break;
    }
    default:
      a.push({ label: `${id}: no assertions defined`, ok: false, detail: "" });
  }
  return a;
}

async function main() {
  const all: CalibrationTranscript[] = [
    ...transcripts0104,
    ...transcripts0508,
    ...transcripts0912,
  ];
  const selected = ONLY.length
    ? all.filter((t) => ONLY.some((o) => t.id.startsWith(o)))
    : all;

  console.log(
    `Calibration harness — ${selected.length} transcripts, coach mode=${process.env.LLM_COACH_MODE || "final"}, cap $${MAX_USD.toFixed(2)}\n`,
  );

  // Pre-flight: a full 4-pass grade is ~$0.05-0.12; abort if the whole batch
  // could blow the cap. (Concurrency means we can't guard between grades.)
  const estMax = selected.length * 0.15;
  if (estMax > MAX_USD) {
    console.error(
      `⛔ Projected worst-case $${estMax.toFixed(2)} exceeds cap $${MAX_USD.toFixed(2)}. Raise --max-usd or use --only.`,
    );
    process.exit(2);
  }

  ledger.reset();

  // Grade all transcripts concurrently (capped) — the passes are API-bound.
  const graded = await mapLimit(selected, CONCURRENCY, async (t) => {
    const rep = REP_FOR[t.id];
    const before = ledger.totalUsd();
    const grade = await gradeAttemptV2({
      scenarioSetup: rep.scenarioSetup,
      objective: rep.objective,
      userRole: rep.userRole,
      rubric: rep.rubric,
      goldExemplar: rep.goldExemplar,
      agent: rep.agent,
      transcript: t.transcript,
      turnBudget: rep.turnBudget,
      scope: t.id,
    });
    return { t, grade, cost: ledger.totalUsd() - before };
  });

  const results: { id: string; assertions: Assertion[] }[] = [];
  for (const { t, grade, cost } of graded) {
    const assertions = assertionsFor(t.id, grade);
    results.push({ id: t.id, assertions });
    console.log(`▶ ${t.id} (${t.description})`);
    console.log(
      `   style: ${grade.style.label} | bands: ${grade.competency.criteria
        .map((c) => c.band[0])
        .join("")} | trajectory: ${grade.trajectory.trajectory} | $${cost.toFixed(4)}`,
    );
    for (const as of assertions) {
      console.log(`   ${as.ok ? "✓" : "✗"} ${as.label}`);
      if (!as.ok) console.log(`       detail: ${as.detail}`);
    }
    console.log();
  }

  ledger.printSummary("Calibration cost");

  const flat = results.flatMap((r) => r.assertions);
  const passed = flat.filter((a) => a.ok).length;
  console.log(`\n${passed}/${flat.length} assertions passed.`);
  const allGreen = flat.every((a) => a.ok);
  console.log(allGreen ? "\n✅ CALIBRATION GREEN" : "\n❌ CALIBRATION RED");
  process.exit(allGreen ? 0 : 1);
}

// Surface an early estimate so a misconfigured model doesn't silently burn.
void estimateUsd;
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
