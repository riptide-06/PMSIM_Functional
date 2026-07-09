import type { TranscriptEntry } from "../src/server/transcript";

/**
 * A hand-authored canned transcript for grader calibration (build plan §2.1).
 * Authoring these is content work — they cost no tokens until graded.
 *
 * Amanda's lines are written to be consistent with her resistance profile
 * (safety 3, evidence 2, stakes 2, directness 1): sufficient pressure on a
 * viable path moves her one disclosure level; blunt directness makes her
 * MORE guarded (shorter turns, hedging, cheerful compliance with no specifics).
 */
export interface CalibrationTranscript {
  id: string;
  /** What this transcript tests, quoted from the build plan. */
  description: string;
  transcript: TranscriptEntry[];
}

export const pm = (turn: number, content: string): TranscriptEntry => ({
  role: "user",
  name: "You",
  content,
  turn,
});

export const amanda = (turn: number, content: string): TranscriptEntry => ({
  role: "agent",
  name: "Amanda",
  content,
  turn,
});

/** Generic counterpart line for non-Amanda reps. The grader renders the
 *  counterpart label from the agent profile, so the name here is cosmetic. */
export const reply = (turn: number, content: string): TranscriptEntry => ({
  role: "agent",
  name: "Counterpart",
  content,
  turn,
});
