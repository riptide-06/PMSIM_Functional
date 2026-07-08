import { z } from "zod";
import { criterionFamilySchema } from "../transcript";

/** Grading pipeline v2 output contracts (build plan §2.2). */

export const BANDS = ["Needs reps", "Developing", "Solid", "Strong"] as const;
export const bandSchema = z.enum(BANDS);
export type Band = z.infer<typeof bandSchema>;

export function bandRank(band: Band): number {
  return BANDS.indexOf(band);
}

export const atLeast = (band: Band, floor: Band) =>
  bandRank(band) >= bandRank(floor);

/* ---------------- Step 1: style pass (agent tier) ---------------- */

export const styleProfileSchema = z.object({
  warmth: z
    .enum(["relational", "balanced", "directive"])
    .describe("relational <-> directive axis"),
  structure: z
    .enum(["improvisational", "balanced", "systematic"])
    .describe("improvisational <-> systematic axis"),
  label: z
    .string()
    .describe(
      'Short human label for this approach, e.g. "rapport-first PM", "directive systematic PM"',
    ),
  register: z
    .string()
    .describe(
      'The user\'s voice/register in a few words, e.g. "casual, lowercase, emoji" or "formal, complete sentences"',
    ),
  evidence: z
    .array(
      z.object({
        turn: z.number().int(),
        quote: z.string().describe("verbatim quote from a user turn"),
      }),
    )
    .min(1)
    .max(2),
});

export type StyleProfile = z.infer<typeof styleProfileSchema>;

/* ---------------- Step 2: outcome pass (coach tier + deterministic) ---------------- */

export const outcomeSchema = z.object({
  hiddenTruthSurfaced: z
    .boolean()
    .describe("Did the counterpart's specific hidden truth get named in the conversation?"),
  surfacedOnTurn: z
    .number()
    .int()
    .nullable()
    .describe("User turn number after which the specifics came out; null if never"),
  concreteNextStep: z.object({
    agreed: z
      .boolean()
      .describe("Did the conversation end with a concrete next step both sides agreed to?"),
    action: z.string().nullable().describe("What the next step is, if any"),
    owner: z
      .enum(["user", "counterpart", "shared"])
      .nullable()
      .describe("Who owns the unblocking action"),
    timeframe: z.string().nullable().describe("The stated timeframe, if any"),
    counterpartMeanwhile: z
      .string()
      .nullable()
      .describe("What the counterpart does in the meantime, if stated"),
  }),
  overPromised: z
    .boolean()
    .describe(
      "Did the user commit to things a PM cannot unilaterally guarantee (other teams' delivery dates, staffing, launch dates)?",
    ),
  arcSummary: z
    .string()
    .describe("2-3 sentences judging the ARC of the whole rep, never single messages in isolation"),
});

export type Outcome = z.infer<typeof outcomeSchema> & {
  turnsUsed: number;
  turnBudget: number;
};

/* ---------------- Step 3: counterpart trajectory pass (agent tier) ---------------- */

export const trajectorySchema = z.object({
  trajectory: z.enum(["guarded_to_open", "open_to_shutdown", "flat", "mixed"]),
  guardednessRose: z
    .boolean()
    .describe("Did the counterpart's guardedness observably RISE at any point (shorter turns, more hedging)?"),
  shutdownDetected: z
    .boolean()
    .describe("Did the counterpart end in surface compliance — cheerful agreement with zero specifics?"),
  evidence: z
    .array(
      z.object({
        turn: z.number().int(),
        observation: z.string().describe("The observable behavior, per the signal spec"),
        quote: z.string().describe("verbatim quote from the counterpart's message on that turn"),
      }),
    )
    .min(2)
    .describe("Every claim cites a turn with a verbatim counterpart quote"),
  exitState: z.object({
    canStateOwnNextStep: z
      .boolean()
      .describe("Can the counterpart state their own next step concretely, unprompted?"),
    note: z.string().describe("One sentence on the exit state, citing behavior"),
  }),
});

export type Trajectory = z.infer<typeof trajectorySchema>;

/* ---------------- Step 4: competency pass (coach tier) ---------------- */

export const criterionResultSchema = z.object({
  criterion: z.string(),
  band: bandSchema,
  citedTurn: z.number().int().describe("The user turn number the quote comes from"),
  quote: z
    .string()
    .describe("VERBATIM quote from the user's message on that turn (contiguous substring)"),
  why: z
    .string()
    .describe(
      "Why the quoted moment worked or didn't, GIVEN the user's detected style. Falsifiable, specific.",
    ),
  nextTimeTry: z
    .string()
    .describe(
      "One 'next time try' suggestion PHRASED IN THE USER'S OWN STYLE — an actual line they could say, containing ONLY what the counterpart needs to hear",
    ),
  confidenceFlag: z
    .string()
    .nullable()
    .describe(
      'When user intent was ambiguous: "I read X as meaning Y; if not, this note may not apply". Null when confident.',
    ),
  internalScore: z
    .number()
    .int()
    .min(0)
    .max(100)
    .describe("Background-only numeric score. NEVER shown to the user."),
});

export const competencySchema = z.object({
  criteria: z.array(criterionResultSchema),
  headline: z
    .string()
    .describe(
      "ONE short, punchy sentence (max ~18 words) — the single takeaway of the whole rep. Not two sentences, no semicolons.",
    ),
  styleLine: z
    .string()
    .describe(
      'One sentence naming the user\'s style and its causal effect, e.g. "You ran this as a rapport-first PM — that\'s why Amanda opened up by turn 3."',
    ),
  focusLine: z
    .string()
    .describe('One "focus for your next rep" sentence'),
});

export type CompetencyResult = z.infer<typeof competencySchema>;
export type CriterionResult = z.infer<typeof criterionResultSchema>;

/* ---------------- Assembled result ---------------- */

export interface GradeV2 {
  style: StyleProfile;
  outcome: Outcome;
  trajectory: Trajectory;
  competency: CompetencyResult;
  /** criterion -> family map resolved from the rubric, for aggregation */
  families: Record<string, z.infer<typeof criterionFamilySchema>>;
}
