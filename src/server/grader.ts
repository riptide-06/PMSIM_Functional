import { z } from "zod";
import { llm } from "./llm";
import type { RubricCriterion, TranscriptEntry } from "./transcript";

/**
 * The grader is the product's credibility. Rules enforced here:
 * 1. Every criterion gets a cited moment QUOTING the user's actual words.
 * 2. Citations are verified server-side against the transcript; the grader
 *    is retried once with a corrective message if it fabricates a quote.
 * 3. Feedback must be falsifiable ("you said X, a strong PM would have said Y"),
 *    never generic praise.
 */

export const criterionGradeSchema = z.object({
  criterion: z.string(),
  score: z.number().describe("0-100"),
  citedTurn: z.number().int().describe("The user turn number the quote comes from"),
  quote: z
    .string()
    .describe("VERBATIM quote from one of the user's messages (a contiguous substring)"),
  assessment: z
    .string()
    .describe("What the quoted moment shows about this criterion, 1-3 sentences, specific"),
  strongerMove: z
    .string()
    .describe("The concrete alternative: what a strong PM would have said at that moment, as an actual line of dialogue"),
});

export const gradeResultSchema = z.object({
  criteria: z.array(criterionGradeSchema),
  summary: z
    .string()
    .describe("2-3 sentence overall summary: the single biggest strength and the single highest-leverage improvement"),
});

export type GradeResult = z.infer<typeof gradeResultSchema>;

export interface ScoredGrade extends GradeResult {
  overallScore: number;
}

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

function findQuoteProblems(
  grade: GradeResult,
  userTurns: Map<number, string>,
): string[] {
  const problems: string[] = [];
  for (const c of grade.criteria) {
    const turnText = userTurns.get(c.citedTurn);
    if (!turnText) {
      problems.push(
        `Criterion "${c.criterion}": cited turn ${c.citedTurn} does not exist as a user turn.`,
      );
    } else if (!normalize(turnText).includes(normalize(c.quote))) {
      problems.push(
        `Criterion "${c.criterion}": the quote "${c.quote}" is not a verbatim substring of user turn ${c.citedTurn}. Quote the user's exact words.`,
      );
    }
  }
  return problems;
}

function buildGraderPrompt(args: {
  scenarioSetup: string;
  objective: string;
  userRole: string;
  rubric: RubricCriterion[];
  goldExemplar: string;
  transcript: TranscriptEntry[];
}): string {
  const rubricBlock = args.rubric
    .map(
      (r) =>
        `- ${r.criterion} (weight ${r.weight}, framework: ${r.framework}): ${r.description}`,
    )
    .join("\n");

  const transcriptBlock = args.transcript
    .map((e) =>
      e.role === "user"
        ? `[USER TURN ${e.turn}] PM: ${e.content}`
        : `${e.name}: ${e.content}`,
    )
    .join("\n\n");

  return `You are an exacting but fair PM interview coach grading a practice rep. The user played: ${args.userRole}.

## Scenario
${args.scenarioSetup}

## The user's objective
${args.objective}

## Rubric (grade EACH criterion, score 0-100)
${rubricBlock}

## What a strong performance looks like (gold exemplar — hidden from the user)
${args.goldExemplar}

## Transcript (user turns are numbered)
${transcriptBlock}

## Grading rules — follow exactly
1. For EVERY rubric criterion, pick the single most diagnostic moment: cite the user turn number and QUOTE the user's exact words verbatim (a contiguous substring of that turn — never paraphrase, never invent).
2. "assessment" must say specifically what that quoted moment demonstrates — good or bad — for the criterion. It must be falsifiable: a claim someone could check against the transcript.
3. "strongerMove" must be an actual line of dialogue a strong PM would have said at that moment (compare with the gold exemplar). Not advice like "ask better questions" — the literal words.
4. NEVER give generic praise ("great job communicating!"). If the user did well, say precisely what worked and why. If they did poorly, say precisely what failed.
5. Score calibration: 85+ = the gold exemplar would barely improve on it. 60-84 = objective advanced but with clear misses. 40-59 = surface-level; the hidden truth stayed mostly hidden or no concrete next step. <40 = counterproductive (blame, interrogation, ignoring answers).
6. If the user never gave grading-relevant material for a criterion (e.g. they never attempted an unblocking action), score it low and cite the moment where it SHOULD have happened, quoting what they said instead.`;
}

export async function gradeAttempt(args: {
  scenarioSetup: string;
  objective: string;
  userRole: string;
  rubric: RubricCriterion[];
  goldExemplar: string;
  transcript: TranscriptEntry[];
}): Promise<ScoredGrade> {
  const prompt = buildGraderPrompt(args);
  const userTurns = new Map(
    args.transcript.filter((e) => e.role === "user").map((e) => [e.turn, e.content]),
  );

  let grade = await llm.completeStructured({
    tier: "coach",
    messages: [{ role: "user", content: prompt }],
    schema: gradeResultSchema,
  });

  // Verify citations; one corrective retry if the grader fabricated quotes.
  const problems = findQuoteProblems(grade, userTurns);
  if (problems.length > 0) {
    grade = await llm.completeStructured({
      tier: "coach",
      messages: [
        { role: "user", content: prompt },
        { role: "assistant", content: JSON.stringify(grade) },
        {
          role: "user",
          content: `Your grading has citation errors — fix them and return the corrected full grading. Quotes MUST be verbatim contiguous substrings of the numbered user turns:\n${problems.join("\n")}`,
        },
      ],
      schema: gradeResultSchema,
    });
    // Last-resort degradation: replace still-broken quotes with the full turn text
    // so the score card never shows a fabricated quote.
    for (const c of grade.criteria) {
      const turnText = userTurns.get(c.citedTurn);
      if (!turnText) {
        const firstTurn = args.transcript.find((e) => e.role === "user");
        c.citedTurn = firstTurn?.turn ?? 1;
        c.quote = firstTurn?.content ?? "";
      } else if (!normalize(turnText).includes(normalize(c.quote))) {
        c.quote = turnText;
      }
    }
  }

  // Clamp scores and compute the weighted overall score.
  const byName = new Map(args.rubric.map((r) => [r.criterion.toLowerCase(), r.weight]));
  let overall = 0;
  let totalWeight = 0;
  for (const c of grade.criteria) {
    c.score = Math.max(0, Math.min(100, c.score));
    const weight = byName.get(c.criterion.toLowerCase()) ?? 1 / grade.criteria.length;
    overall += c.score * weight;
    totalWeight += weight;
  }
  const overallScore = totalWeight > 0 ? Math.round(overall / totalWeight) : 0;

  return { ...grade, overallScore };
}
