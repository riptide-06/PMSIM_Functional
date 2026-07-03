import { generateText, Output, type ModelMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import type { z } from "zod";

/**
 * Single LLM abstraction layer. ALL model calls in this app go through here.
 *
 * - tier "agent": cheap, fast model — roleplay agent turns.
 * - tier "coach": strongest model — grading and feedback.
 *
 * Provider is selected by LLM_PROVIDER ("anthropic" | "openai" | "gateway").
 * Models can be overridden with LLM_AGENT_MODEL / LLM_COACH_MODEL.
 */
export type LlmTier = "agent" | "coach";

type Provider = "anthropic" | "openai" | "gateway";

const DEFAULT_MODELS: Record<Provider, Record<LlmTier, string>> = {
  // Direct Anthropic API IDs — dashes are correct here (e.g. "claude-opus-4-8").
  anthropic: { agent: "claude-haiku-4-5", coach: "claude-opus-4-8" },
  openai: { agent: "gpt-5.4-mini", coach: "gpt-5.5" },
  // Vercel AI Gateway slugs ("provider/model", dots for versions).
  gateway: { agent: "anthropic/claude-haiku-4.5", coach: "anthropic/claude-opus-4.8" },
};

function resolveModel(tier: LlmTier) {
  const provider = (process.env.LLM_PROVIDER || "anthropic") as Provider;
  if (!(provider in DEFAULT_MODELS)) {
    throw new Error(`Unknown LLM_PROVIDER "${provider}"`);
  }
  const override =
    tier === "agent" ? process.env.LLM_AGENT_MODEL : process.env.LLM_COACH_MODEL;
  const modelId = override || DEFAULT_MODELS[provider][tier];

  switch (provider) {
    case "anthropic":
      return anthropic(modelId);
    case "openai":
      return openai(modelId);
    case "gateway":
      // Plain string → routed via Vercel AI Gateway (AI_GATEWAY_API_KEY / OIDC)
      return modelId;
  }
}

export interface CompleteOptions {
  tier: LlmTier;
  /** System prompt. */
  instructions?: string;
  messages: ModelMessage[];
}

async function complete(opts: CompleteOptions): Promise<string> {
  const { text } = await generateText({
    model: resolveModel(opts.tier),
    instructions: opts.instructions,
    messages: opts.messages,
  });
  return text;
}

export interface CompleteStructuredOptions<SCHEMA extends z.ZodTypeAny>
  extends CompleteOptions {
  schema: SCHEMA;
}

/** Structured-output variant (used by the grader). Returns schema-validated data. */
async function completeStructured<SCHEMA extends z.ZodTypeAny>(
  opts: CompleteStructuredOptions<SCHEMA>,
): Promise<z.infer<SCHEMA>> {
  const { output } = await generateText({
    model: resolveModel(opts.tier),
    instructions: opts.instructions,
    messages: opts.messages,
    output: Output.object({ schema: opts.schema }),
  });
  return output as z.infer<SCHEMA>;
}

export const llm = { complete, completeStructured };
