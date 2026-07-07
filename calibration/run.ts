import "dotenv/config";
import { gradeAttemptV2 } from "../src/server/grading/pipeline";
import { atLeast, bandRank, type Band } from "../src/server/grading/types";
import { ledger, estimateUsd } from "../src/server/cost";
import { parseAgentProfile } from "../src/server/agent-profile";
import { SLIPPING_STANDUP } from "../prisma/seed-data/slipping-standup";
import type { RepSeed } from "../prisma/seed-data/types";
import type { GradeV2 } from "../src/server/grading/types";
import { transcripts0104 } from "./transcripts-01-04";
import { transcripts0508 } from "./transcripts-05-08";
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
const ONLY = flag("only", "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Which rep each transcript belongs to (all Amanda for phase 1).
const REP_FOR: Record<string, RepSeed> = {};
for (const t of [...transcripts0104, ...transcripts0508]) {
  REP_FOR[t.id] = SLIPPING_STANDUP;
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
    default:
      a.push({ label: `${id}: no assertions defined`, ok: false, detail: "" });
  }
  return a;
}

function projectedRemainingBudget(): number {
  return MAX_USD - ledger.totalUsd();
}

async function main() {
  const all: CalibrationTranscript[] = [...transcripts0104, ...transcripts0508];
  const selected = ONLY.length
    ? all.filter((t) => ONLY.some((o) => t.id.startsWith(o)))
    : all;

  console.log(
    `Calibration harness — ${selected.length} transcripts, coach mode=${process.env.LLM_COACH_MODE || "final"}, cap $${MAX_USD.toFixed(2)}\n`,
  );

  ledger.reset();
  const results: { id: string; assertions: Assertion[] }[] = [];

  for (const t of selected) {
    // Rough pre-flight cost guard: a full 4-pass grade is well under $0.20 on
    // dev models; abort before starting one if we're already near the cap.
    if (projectedRemainingBudget() < 0.2) {
      console.error(
        `\n⛔ Spend cap: $${ledger.totalUsd().toFixed(4)} spent, <$0.20 headroom under $${MAX_USD} cap. Stopping before "${t.id}".`,
      );
      ledger.printSummary("Calibration (aborted)");
      process.exit(2);
    }

    const rep = REP_FOR[t.id];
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

    process.stdout.write(`▶ ${t.id} (${t.description})\n`);
    const before = ledger.totalUsd();
    const grade = await gradeAttemptV2({
      scenarioSetup: rep.scenarioSetup,
      objective: rep.objective,
      userRole: rep.userRole,
      rubric: rep.rubric,
      goldExemplar: rep.goldExemplar,
      agent,
      transcript: t.transcript,
      turnBudget: rep.turnBudget,
      scope: t.id,
    });
    const cost = ledger.totalUsd() - before;

    const assertions = assertionsFor(t.id, grade);
    results.push({ id: t.id, assertions });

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
