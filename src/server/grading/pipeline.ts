import { llm } from "../llm";
import type { AgentProfile } from "../agent-profile";
import type { RubricCriterion, TranscriptEntry } from "../transcript";
import {
  competencySchema,
  outcomeSchema,
  styleProfileSchema,
  trajectorySchema,
  type CompetencyResult,
  type GradeV2,
  type Outcome,
  type StyleProfile,
  type Trajectory,
} from "./types";

/**
 * Grading pipeline v2 (build plan §2.2). Four passes:
 *   1. STYLE   (agent tier)  — classify approach, never judge.
 *   2. OUTCOME (coach tier)  — objective facts + arc, plus deterministic checks.
 *   3. TRAJECTORY (agent tier) — observable counterpart experience only.
 *   4. COMPETENCY (coach tier) — style-aware, cited, banded, style-matched advice.
 *
 * The credibility rule (verbatim citations verified server-side) still holds:
 * every competency criterion and every trajectory claim quotes real turns,
 * verified after the fact and retried once.
 */

export interface GradeInput {
  scenarioSetup: string;
  objective: string;
  userRole: string;
  rubric: RubricCriterion[];
  goldExemplar: string;
  agent: AgentProfile;
  transcript: TranscriptEntry[];
  turnBudget: number;
  /** cost-ledger scope label */
  scope?: string;
}

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

function userTurnMap(transcript: TranscriptEntry[]): Map<number, string> {
  return new Map(
    transcript.filter((e) => e.role === "user").map((e) => [e.turn, e.content]),
  );
}

function counterpartTurnMap(
  transcript: TranscriptEntry[],
): Map<number, string> {
  return new Map(
    transcript.filter((e) => e.role === "agent").map((e) => [e.turn, e.content]),
  );
}

function renderTranscript(
  transcript: TranscriptEntry[],
  counterpartName: string,
): string {
  return transcript
    .map((e) =>
      e.role === "user"
        ? `[USER TURN ${e.turn}] PM: ${e.content}`
        : `[${counterpartName} responds to turn ${e.turn}] ${counterpartName}: ${e.content}`,
    )
    .join("\n\n");
}

/* ============================ Step 1: STYLE ============================ */

const STYLE_INSTRUCTIONS = `You classify a PM's conversational STYLE from a practice transcript. You NEVER judge quality — a later grader does that. Two axes:
- warmth: relational <-> directive (how the PM relates to the other person)
- structure: improvisational <-> systematic (how the PM organizes their approach)
Give a short human label and capture the PM's register (their actual voice). Cite 1-2 verbatim quotes from the PM's own turns as evidence. Classification only. Never comment on whether the approach was good or bad.`;

async function stylePass(input: GradeInput): Promise<StyleProfile> {
  const prompt = `Classify this PM's style. Cite verbatim quotes from their turns.

## Transcript
${renderTranscript(input.transcript, input.agent.name)}`;

  return llm.completeStructured({
    tier: "agent",
    instructions: STYLE_INSTRUCTIONS,
    messages: [{ role: "user", content: prompt }],
    schema: styleProfileSchema,
    scope: input.scope,
  });
}

/* ============================ Step 2: OUTCOME ============================ */

const OUTCOME_INSTRUCTIONS = `You extract OBJECTIVE OUTCOMES from a PM practice rep. You are not scoring style. Judge the ARC of the whole conversation, never individual messages in isolation — a rough opening that is recovered later must not count against the outcome.

Determine, as facts:
- Whether the counterpart's specific hidden truth was surfaced, and after which user turn.
- Whether a concrete next step was agreed: a real action, an owner, a timeframe, and what the counterpart does meanwhile. Partial commitments count as not-fully-concrete.
- Whether the PM over-promised — committing to things a PM cannot unilaterally guarantee (another team's delivery, staffing decisions, moving a launch date on their own authority).

Be strict about "concrete": "let's sync later", "ping them again", or vague encouragement is NOT a concrete next step.`;

async function outcomePass(input: GradeInput): Promise<Outcome> {
  const prompt = `## Scenario
${input.scenarioSetup}

## The counterpart's hidden truth (for your reference — did it get surfaced?)
${input.agent.hiddenTruth}

## Transcript
${renderTranscript(input.transcript, input.agent.name)}`;

  const result = await llm.completeStructured({
    tier: "coach",
    instructions: OUTCOME_INSTRUCTIONS,
    messages: [{ role: "user", content: prompt }],
    schema: outcomeSchema,
    scope: input.scope,
  });

  const turnsUsed = input.transcript.filter((e) => e.role === "user").length;
  return { ...result, turnsUsed, turnBudget: input.turnBudget };
}

/* ============================ Step 3: TRAJECTORY ============================ */

function trajectoryInstructions(agent: AgentProfile): string {
  const spec = agent.counterpartSignalSpec;
  return `You are a neutral observer reading how a conversation LANDED on ${agent.name}. You judge ONLY from observable behavior in ${agent.name}'s messages — never ask how they feel, never trust in-character self-report (characters are agreeable by design; self-report inflates).

For THIS character, you are reading: ${spec.measures}.

Signs of OPENING UP:
${spec.openingUp.map((s) => `- ${s}`).join("\n")}

Signs of SHUTTING DOWN (guarding):
${spec.shuttingDown.map((s) => `- ${s}`).join("\n")}

CRITICAL: cheerful agreement with zero specifics is a SHUTDOWN tell, not success. Do not mistake compliance for openness.

Exit state to assess: ${spec.exitStateSpec}

Read the message-length arc, hedging density, whether information was volunteered vs extracted, and any unprompted risk admissions. Every claim MUST cite a specific turn and quote ${agent.name}'s exact words verbatim. Produce at least two cited observations.`;
}

async function trajectoryPass(input: GradeInput): Promise<Trajectory> {
  const prompt = `Read how this conversation landed on ${input.agent.name}, using only observable behavior. Cite verbatim quotes from ${input.agent.name}'s messages.

## Transcript
${renderTranscript(input.transcript, input.agent.name)}`;

  return llm.completeStructured({
    tier: "agent",
    instructions: trajectoryInstructions(input.agent),
    messages: [{ role: "user", content: prompt }],
    schema: trajectorySchema,
    scope: input.scope,
  });
}

/* ============================ Step 4: COMPETENCY ============================ */

function competencyInstructions(): string {
  return `You are an exacting but fair PM interview coach writing the final competency read on a practice rep. You are given the PM's detected STYLE, the objective OUTCOME, and how the conversation LANDED on the counterpart. Use all three.

GRADER RULES — follow exactly:
1. Multiple styles can earn Strong. Grade the EFFECT on the counterpart and the project — never formality, tone, or how closely the PM matched some ideal "PM voice".
2. Substance is non-negotiable in every style: for unblocking-type criteria, Strong REQUIRES who / by when / what the counterpart does meanwhile. A warm rapport that lands no concrete commitment is dinged on COMMITMENT, not on tone — and the suggestion must still read warm.
3. Every criterion gets a band: "Needs reps" | "Developing" | "Solid" | "Strong".
4. Every criterion cites ONE diagnostic moment: the user turn number and a VERBATIM contiguous substring of that turn. Never paraphrase, never invent.
5. "why" explains what that moment shows GIVEN the user's style, falsifiably.
6. "nextTimeTry" is an actual line of dialogue phrased IN THE USER'S OWN STYLE and register, containing ONLY what the counterpart needs to hear. NEVER leak internal manager-framing into a message meant for a dev. If the user was casual and lowercase, the suggestion is casual and lowercase.
7. "Read of the person": credit noticing which approach was landing (cite the counterpart's tells) and adapting when one bounced. Grade path FIT and execution, never path choice by itself. A gracefully handled non-confession can band Solid; a lucky confession with no read of the person can band LOWER on listening than a graceful failure.
8. confidenceFlag: whenever you had to INFER or guess what the user actually meant on the moment you cite — the phrasing could plausibly mean two different things, the intent is underspecified, or the counterpart themselves asked the user to clarify ("unless you mean something else?") — you MUST set confidenceFlag in the form "I read X as meaning Y; if not, this note may not apply." Only leave it null when the user's intent on that moment is genuinely unambiguous. When a rep contains a clearly ambiguous user move, at least one criterion citing that move should carry a flag.
9. internalScore (0-100) is BACKGROUND ONLY and is never shown to the user — score it honestly for trend tracking.
10. No generic praise. If something worked, say precisely what and why. If it failed, say precisely what failed.`;
}

async function competencyPass(
  input: GradeInput,
  style: StyleProfile,
  outcome: Outcome,
  trajectory: Trajectory,
): Promise<CompetencyResult> {
  const rubricBlock = input.rubric
    .map(
      (r) =>
        `- ${r.criterion} (family: ${r.family}, framework: ${r.framework}): ${r.description}`,
    )
    .join("\n");

  const prompt = `The user played: ${input.userRole}.

## Scenario
${input.scenarioSetup}

## The user's objective
${input.objective}

## Detected STYLE (from the style pass — grade in light of this)
label: ${style.label}
warmth: ${style.warmth}; structure: ${style.structure}
register: ${style.register}

## Objective OUTCOME (from the outcome pass)
${JSON.stringify(outcome, null, 2)}

## How it LANDED on ${input.agent.name} (from the trajectory pass)
${JSON.stringify(trajectory, null, 2)}

## Rubric — band EACH criterion
${rubricBlock}

## What strong looks like (gold exemplar — hidden from the user)
${input.goldExemplar}

## Transcript (user turns numbered)
${renderTranscript(input.transcript, input.agent.name)}

Produce a banded result for every rubric criterion, plus the headline, style line (name the style and its causal effect on the counterpart), and a single focus line for next time.`;

  return llm.completeStructured({
    tier: "coach",
    instructions: competencyInstructions(),
    messages: [{ role: "user", content: prompt }],
    schema: competencySchema,
    scope: input.scope,
  });
}

/* ===================== Citation verification (credibility rule) ===================== */

function competencyQuoteProblems(
  competency: CompetencyResult,
  userTurns: Map<number, string>,
): string[] {
  const problems: string[] = [];
  for (const c of competency.criteria) {
    const turnText = userTurns.get(c.citedTurn);
    if (!turnText) {
      problems.push(
        `Criterion "${c.criterion}": cited user turn ${c.citedTurn} does not exist.`,
      );
    } else if (!normalize(turnText).includes(normalize(c.quote))) {
      problems.push(
        `Criterion "${c.criterion}": quote "${c.quote}" is not a verbatim substring of user turn ${c.citedTurn}.`,
      );
    }
  }
  return problems;
}

/** Last-resort degrade: replace an unfixable quote with the full turn text so
 *  the card never renders a fabricated quote. */
function repairCompetencyQuotes(
  competency: CompetencyResult,
  userTurns: Map<number, string>,
  transcript: TranscriptEntry[],
) {
  const firstUser = transcript.find((e) => e.role === "user");
  for (const c of competency.criteria) {
    const turnText = userTurns.get(c.citedTurn);
    if (!turnText) {
      c.citedTurn = firstUser?.turn ?? 1;
      c.quote = firstUser?.content ?? "";
    } else if (!normalize(turnText).includes(normalize(c.quote))) {
      c.quote = turnText;
    }
  }
}

/** Drop trajectory evidence whose quote isn't a real counterpart substring. */
function pruneTrajectoryEvidence(
  trajectory: Trajectory,
  counterpartTurns: Map<number, string>,
) {
  trajectory.evidence = trajectory.evidence.filter((e) => {
    const turnText = counterpartTurns.get(e.turn);
    return turnText && normalize(turnText).includes(normalize(e.quote));
  });
}

/* ============================ Orchestrator ============================ */

export async function gradeAttemptV2(input: GradeInput): Promise<GradeV2> {
  const userTurns = userTurnMap(input.transcript);
  const counterpartTurns = counterpartTurnMap(input.transcript);

  // Steps 1-3 are independent — run concurrently.
  const [style, outcome, trajectory] = await Promise.all([
    stylePass(input),
    outcomePass(input),
    trajectoryPass(input),
  ]);

  pruneTrajectoryEvidence(trajectory, counterpartTurns);

  // Step 4 depends on 1-3.
  let competency = await competencyPass(input, style, outcome, trajectory);

  // Credibility rule: verify verbatim citations, one corrective retry.
  const problems = competencyQuoteProblems(competency, userTurns);
  if (problems.length > 0) {
    competency = await competencyPass(
      { ...input, scope: input.scope },
      style,
      outcome,
      trajectory,
    );
    if (competencyQuoteProblems(competency, userTurns).length > 0) {
      repairCompetencyQuotes(competency, userTurns, input.transcript);
    }
  }

  const families = Object.fromEntries(
    input.rubric.map((r) => [r.criterion, r.family]),
  );

  return { style, outcome, trajectory, competency, families };
}
