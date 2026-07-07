import { generateText, Output, type ModelMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import type { z } from "zod";
import { ledger } from "./cost";

/**
 * Single LLM abstraction layer. ALL model calls in this app go through here.
 *
 * - tier "agent": cheap, fast model — roleplay agent turns, classification
 *   passes, synthetic self-play users. Haiku-class everywhere (build plan §9).
 * - tier "coach": strongest model — grading and feedback. Split into a DEV
 *   model (Sonnet-class, all prompt iteration) and a FINAL model (Opus-class,
 *   gate validation runs only), selected by LLM_COACH_MODE=dev|final.
 *
 * Provider is selected by LLM_PROVIDER ("anthropic" | "openai" | "gateway").
 * Overrides: LLM_AGENT_MODEL, LLM_COACH_MODEL (hard override for the coach
 * tier regardless of mode), LLM_COACH_MODEL_DEV, LLM_COACH_MODEL_FINAL.
 *
 * Every call is recorded in the cost ledger (src/server/cost.ts).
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

// Sonnet-class dev coach models: all grader-prompt iteration runs here (§9).
const DEV_COACH_MODELS: Record<Provider, string> = {
  anthropic: "claude-sonnet-5",
  openai: "gpt-5.5-mini",
  gateway: "anthropic/claude-sonnet-5",
};

function currentProvider(): Provider {
  const provider = (process.env.LLM_PROVIDER || "anthropic") as Provider;
  if (!(provider in DEFAULT_MODELS)) {
    throw new Error(`Unknown LLM_PROVIDER "${provider}"`);
  }
  return provider;
}

function resolveModelId(tier: LlmTier): string {
  const provider = currentProvider();
  if (tier === "agent") {
    return process.env.LLM_AGENT_MODEL || DEFAULT_MODELS[provider].agent;
  }
  // Coach tier: hard override wins; otherwise dev/final mode split.
  if (process.env.LLM_COACH_MODEL) return process.env.LLM_COACH_MODEL;
  const mode = process.env.LLM_COACH_MODE === "dev" ? "dev" : "final";
  if (mode === "dev") {
    return process.env.LLM_COACH_MODEL_DEV || DEV_COACH_MODELS[provider];
  }
  return process.env.LLM_COACH_MODEL_FINAL || DEFAULT_MODELS[provider].coach;
}

function resolveModel(tier: LlmTier) {
  const modelId = resolveModelId(tier);
  switch (currentProvider()) {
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
  /** System prompt. Keep static prefixes first — prompt-cache friendliness. */
  instructions?: string;
  messages: ModelMessage[];
  /** Cost-ledger scope label (e.g. attemptId, calibration transcript name). */
  scope?: string;
}

function recordUsage(
  opts: CompleteOptions,
  usage: {
    inputTokens: number | undefined;
    outputTokens: number | undefined;
    inputTokenDetails: {
      cacheReadTokens: number | undefined;
      cacheWriteTokens: number | undefined;
    };
  },
) {
  ledger.record({
    model: resolveModelId(opts.tier),
    tier: opts.tier,
    scope: opts.scope ?? "",
    inputTokens: usage.inputTokens ?? 0,
    outputTokens: usage.outputTokens ?? 0,
    cacheReadTokens: usage.inputTokenDetails.cacheReadTokens ?? 0,
    cacheWriteTokens: usage.inputTokenDetails.cacheWriteTokens ?? 0,
  });
}

async function complete(opts: CompleteOptions): Promise<string> {
  const { text, usage } = await generateText({
    model: resolveModel(opts.tier),
    instructions: opts.instructions,
    messages: opts.messages,
  });
  recordUsage(opts, usage);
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
  const { output, usage } = await generateText({
    model: resolveModel(opts.tier),
    instructions: opts.instructions,
    messages: opts.messages,
    output: Output.object({ schema: opts.schema }),
  });
  recordUsage(opts, usage);
  return output as z.infer<SCHEMA>;
}

export const llm = { complete, completeStructured };
