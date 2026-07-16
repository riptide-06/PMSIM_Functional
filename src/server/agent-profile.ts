import { z } from "zod";

/**
 * Structured character definition (build plan §2.3). Everything about a
 * character lives in the Agent record as data conforming to these schemas;
 * the engine renders one generic system prompt from it. Adding an agent must
 * never require engine-code changes — if it does, extend this template.
 */

export const unlockPathSchema = z.object({
  /** The approach a PM can take to unlock this character. */
  path: z.enum(["safety", "evidence", "stakes", "directness"]),
  /**
   * 0-3: how strongly this character responds to the path.
   * 3 = primary unlock; 2 = viable; 1 = works only with trust established;
   * 0 = actively backfires.
   */
  sensitivity: z.number().int().min(0).max(3),
  /** What a sufficient attempt on this path looks like for THIS character. */
  notes: z.string(),
});

export const counterpartSignalSpecSchema = z.object({
  /** What dimension the trajectory pass measures for this character
   *  (e.g. "psychological safety / openness" vs "confidence / trust"). */
  measures: z.string(),
  /** Observable behaviors that indicate the conversation is working. */
  openingUp: z.array(z.string()),
  /** Observable behaviors that indicate guarding/shutdown — including any
   *  false-positive tells (e.g. cheerful agreement + zero specifics). */
  shuttingDown: z.array(z.string()),
  /** What a healthy vs unhealthy exit state observably looks like. */
  exitStateSpec: z.string(),
});

export const agentProfileSchema = z.object({
  name: z.string(),
  role: z.string(),
  personality: z.string(),
  scene: z.string(),
  hiddenTruth: z.string(),
  resistanceLevel: z.number().int().min(1).max(3),
  unlockPaths: z.array(unlockPathSchema),
  tells: z.array(z.string()),
  /**
   * What pushes THIS character back DOWN the ladder / into their resistance
   * mode. Character-specific: blunt directness guards Amanda but WINS Priya,
   * so this must be data, not engine logic (build plan §2.3/§3.5).
   */
  guardingTriggers: z.array(z.string()),
  /**
   * What this character observably does when a guarding trigger hits — their
   * shutdown/resistance behavior (Amanda: cheerful surface compliance;
   * Marcus: "all good, I've got it" deflection; Priya: escalates pressure).
   */
  guardedBehavior: z.string(),
  counterpartSignalSpec: counterpartSignalSpecSchema,
  exitConditions: z.string(),
  humanization: z.string(),
});

export type UnlockPath = z.infer<typeof unlockPathSchema>;
export type CounterpartSignalSpec = z.infer<typeof counterpartSignalSpecSchema>;
export type AgentProfile = z.infer<typeof agentProfileSchema>;

/** The counterpart's archetype = its highest-sensitivity unlock path.
 *  Drives the assessment's "counterpart read" (build plan §4.2). */
export function primaryUnlockPath(unlockPaths: UnlockPath[]): UnlockPath["path"] {
  if (unlockPaths.length === 0) return "safety";
  return unlockPaths.reduce((best, p) =>
    p.sensitivity > best.sensitivity ? p : best,
  ).path;
}

/** Parse an Agent DB row (Json columns) into a validated profile. */
export function parseAgentProfile(row: {
  name: string;
  role: string;
  personality: string;
  scene: string;
  hiddenTruth: string;
  resistanceLevel: number;
  unlockPaths: unknown;
  tells: unknown;
  guardingTriggers: unknown;
  guardedBehavior: string;
  counterpartSignalSpec: unknown;
  exitConditions: string;
  humanization: string;
}): AgentProfile {
  return agentProfileSchema.parse({
    ...row,
    unlockPaths: row.unlockPaths ?? [],
    tells: row.tells ?? [],
    guardingTriggers: row.guardingTriggers ?? [],
    counterpartSignalSpec: row.counterpartSignalSpec ?? {},
  });
}
