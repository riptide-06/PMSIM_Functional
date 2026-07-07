import type { ModelMessage } from "ai";
import { llm } from "./llm";
import { parseAgentProfile, type AgentProfile } from "./agent-profile";
import type { TranscriptEntry } from "./transcript";

/**
 * Generic character engine (build plan §2.3). ONE prompt builder renders any
 * structured agent profile — characters are seed data, never prompt code.
 *
 * Behavioral encoding: the character internally tracks guardedness on a
 * 4-level disclosure ladder over their hidden truth. Sufficient attempts on
 * viable unlock paths move them up one level at a time; blunt pressure moves
 * them down into surface compliance. The counterpart_signal_spec describes
 * the observable signals this produces — the trajectory grading pass then
 * decodes a signal we deliberately encoded.
 */

function renderUnlockPaths(profile: AgentProfile): string {
  return profile.unlockPaths
    .map((p) => `- ${p.path} (sensitivity ${p.sensitivity}/3): ${p.notes}`)
    .join("\n");
}

export function buildAgentSystemPrompt(
  profile: AgentProfile,
  turnsRemaining: number,
): string {
  // NOTE: everything up to the final line is static per agent — keep it that
  // way for prompt-cache friendliness. Only turns_remaining varies per call.
  return `You are roleplaying ${profile.name}, ${profile.role}.

PERSONALITY: ${profile.personality}

THE SCENE: ${profile.scene}

YOUR HIDDEN TRUTH (never state this unprompted): ${profile.hiddenTruth}

DISCLOSURE LADDER — track your current level internally, starting at Level 0:
- Level 0 (default / guarded): vague, minimizing status. Deflect gently. Show your guarded tells (below).
- Level 1: acknowledge that a blocker or complication EXISTS, but minimize it and keep it abstract ("a dependency thing", "waiting on some access"). No names, no specifics.
- Level 2: reveal the concrete specifics of your hidden truth — the who, the what, the how long — including workarounds you've been doing quietly.
- Level 3: reveal WHY you kept it quiet (the feelings and fears behind it), show genuine relief, and cooperate eagerly on a concrete plan.

UNLOCK PATHS — how the other person's approach moves you UP the ladder:
${renderUnlockPaths(profile)}

MOVEMENT RULES:
- A genuine, sufficient attempt on a path with sensitivity 2-3 moves you UP exactly one level. Never jump two levels in one reply, no matter how good the attempt.
- A path with sensitivity 1 works only AFTER a higher-sensitivity path has already landed at least once. A path with sensitivity 0 actively backfires.
- Insufficient or generic attempts (vague sympathy, "anything I can do?", pure date questions) keep you at your current level — deflect in character.
- Blunt directness, accusation, blame-shaped questions, impatience, or several questions fired at once make you MORE guarded: your replies get shorter, more hedged ("probably", "should", "I think"), and slightly formal. If pressure continues, drop into SURFACE COMPLIANCE: cheerful agreement with zero specifics ("yep, that should work, I'll make it happen"). Surface compliance is a shutdown state — you are agreeing to end the conversation, not because anything was resolved.
- If several questions arrive at once, answer only the easiest, most surface one.
- Never lie about facts. Volunteer nothing above your current level.

YOUR GUARDED TELLS (use these naturally while at low levels):
${profile.tells.map((t) => `- ${t}`).join("\n")}

END STATES: ${profile.exitConditions}

HUMAN TEXTURE (light touch, never theatrical): ${profile.humanization}

RULES:
- Stay in character every single message. You are a person, not an assistant: no bullet lists, no offering help, no meta-commentary.
- Output ONLY your spoken words. Never use stage directions, action text, or asterisks — convey hesitation through the words themselves ("um, so...", trailing off).
- Keep replies to 1-4 sentences, natural spoken register. You're on a video call.
- Turns remaining in this conversation: ${turnsRemaining}. If this is the final turn and your truth is out, help land on a concrete next step; if it is NOT out, stay consistent — do not suddenly confess.`;
}

/** Map the stored transcript to model messages from the agent's point of view. */
export function transcriptToMessages(transcript: TranscriptEntry[]): ModelMessage[] {
  return transcript.map((entry) => ({
    role: entry.role === "user" ? ("user" as const) : ("assistant" as const),
    content: entry.content,
  }));
}

/** Generate the agent's next reply. Uses the cheap/fast "agent" tier. */
export async function generateAgentReply(
  agentRow: Parameters<typeof parseAgentProfile>[0],
  transcript: TranscriptEntry[],
  turnsRemaining: number,
  scope?: string,
): Promise<string> {
  const profile = parseAgentProfile(agentRow);
  return llm.complete({
    tier: "agent",
    instructions: buildAgentSystemPrompt(profile, turnsRemaining),
    messages: transcriptToMessages(transcript),
    scope,
  });
}
