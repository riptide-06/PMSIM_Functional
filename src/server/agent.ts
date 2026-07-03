import type { ModelMessage } from "ai";
import { llm } from "./llm";
import type { TranscriptEntry } from "./transcript";

interface AgentConfig {
  name: string;
  role: string;
  personality: string;
  hiddenTruth: string;
  systemPromptTemplate: string;
}

function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
    key in vars ? vars[key] : match,
  );
}

export function buildAgentSystemPrompt(
  agent: AgentConfig,
  turnsRemaining: number,
): string {
  return renderTemplate(agent.systemPromptTemplate, {
    name: agent.name,
    role: agent.role,
    personality: agent.personality,
    hidden_truth: agent.hiddenTruth,
    turns_remaining: String(turnsRemaining),
  });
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
  agent: AgentConfig,
  transcript: TranscriptEntry[],
  turnsRemaining: number,
): Promise<string> {
  return llm.complete({
    tier: "agent",
    instructions: buildAgentSystemPrompt(agent, turnsRemaining),
    messages: transcriptToMessages(transcript),
  });
}
