import { z } from "zod";
import type { AgentProfile } from "./agent-profile";
import type { RubricCriterion, TranscriptEntry } from "./transcript";
import { gradeAttemptV2, type GradeInput } from "./grading/pipeline";
import { bandSchema, type GradeV2 } from "./grading/types";

/**
 * The grader is the product's credibility. Grader v2 (build plan §2.2) grades
 * substance and counterpart-effect, never style; foreground numbers are gone.
 *
 * This module is the thin persistence-shaping layer over the 4-pass pipeline
 * (grading/pipeline.ts): it runs the pipeline and reshapes the result into
 * exactly what the score card renders (no numbers) plus the background-only
 * internal_scores kept for progress trends.
 */

/** Exactly what the score card UI renders (build plan §2.5) — no numbers. */
export const scoreCardCriterionSchema = z.object({
  criterion: z.string(),
  family: z.string(),
  band: bandSchema,
  citedTurn: z.number().int(),
  quote: z.string(),
  why: z.string(),
  nextTimeTry: z.string(),
  confidenceFlag: z.string().nullable(),
});

export const trajectoryEvidenceSchema = z.object({
  turn: z.number().int(),
  observation: z.string(),
  quote: z.string(),
});

export const scoreCardSchema = z.object({
  headline: z.string(),
  styleLine: z.string(),
  styleLabel: z.string(),
  counterpartName: z.string(),
  trajectory: z.object({
    label: z.enum(["guarded_to_open", "open_to_shutdown", "flat", "mixed"]),
    shutdownDetected: z.boolean(),
    guardednessRose: z.boolean(),
    exitStateNote: z.string(),
    evidence: z.array(trajectoryEvidenceSchema),
  }),
  criteria: z.array(scoreCardCriterionSchema),
  focusLine: z.string(),
});

export type ScoreCard = z.infer<typeof scoreCardSchema>;

export interface GradedAttempt {
  /** Rendered on the score card — never contains numbers. */
  scoreCard: ScoreCard;
  /** Background only: numeric 0-100 per criterion. Never rendered. */
  internalScores: Record<string, number>;
  /** Raw pass outputs, persisted for aggregation/debugging. */
  styleProfile: GradeV2["style"];
  trajectory: GradeV2["trajectory"];
  criterionBands: Array<{ criterion: string; family: string; band: string }>;
}

function toScoreCard(agentName: string, g: GradeV2): ScoreCard {
  return {
    headline: g.competency.headline,
    styleLine: g.competency.styleLine,
    styleLabel: g.style.label,
    counterpartName: agentName,
    trajectory: {
      label: g.trajectory.trajectory,
      shutdownDetected: g.trajectory.shutdownDetected,
      guardednessRose: g.trajectory.guardednessRose,
      exitStateNote: g.trajectory.exitState.note,
      evidence: g.trajectory.evidence,
    },
    criteria: g.competency.criteria.map((c) => ({
      criterion: c.criterion,
      family: g.families[c.criterion] ?? "discovery",
      band: c.band,
      citedTurn: c.citedTurn,
      quote: c.quote,
      why: c.why,
      nextTimeTry: c.nextTimeTry,
      confidenceFlag: c.confidenceFlag,
    })),
    focusLine: g.competency.focusLine,
  };
}

export async function gradeAttempt(args: {
  scenarioSetup: string;
  objective: string;
  userRole: string;
  rubric: RubricCriterion[];
  goldExemplar: string;
  agent: AgentProfile;
  transcript: TranscriptEntry[];
  turnBudget: number;
  scope?: string;
}): Promise<GradedAttempt> {
  const input: GradeInput = { ...args };
  const g = await gradeAttemptV2(input);

  const internalScores: Record<string, number> = {};
  for (const c of g.competency.criteria) {
    internalScores[c.criterion] = c.internalScore;
  }

  return {
    scoreCard: toScoreCard(args.agent.name, g),
    internalScores,
    styleProfile: g.style,
    trajectory: g.trajectory,
    criterionBands: g.competency.criteria.map((c) => ({
      criterion: c.criterion,
      family: g.families[c.criterion] ?? "discovery",
      band: c.band,
    })),
  };
}
