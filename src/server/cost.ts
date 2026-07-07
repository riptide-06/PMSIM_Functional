/**
 * Cost governor: token/cost accounting for every LLM call (build plan §9).
 *
 * - Every llm.complete/completeStructured call records model + tokens here and
 *   logs one line: model, tokens in/out (with cache split), estimated USD.
 * - `ledger` accumulates per-process totals, grouped by an optional scope
 *   label (e.g. an attemptId or a calibration transcript name), so harnesses
 *   can print per-rep and per-run totals and enforce --max-usd caps.
 */

/** USD per million tokens. cacheRead ≈ 0.1× input, cacheWrite ≈ 1.25× input. */
interface ModelPricing {
  inputPerMTok: number;
  outputPerMTok: number;
}

// Substring-matched against the model id (works for both direct Anthropic ids
// and gateway slugs like "anthropic/claude-opus-4.8" — dots/dashes normalized).
const PRICING: Array<[pattern: string, pricing: ModelPricing]> = [
  ["claude-haiku-4-5", { inputPerMTok: 1, outputPerMTok: 5 }],
  ["claude-sonnet-5", { inputPerMTok: 3, outputPerMTok: 15 }],
  ["claude-sonnet-4-6", { inputPerMTok: 3, outputPerMTok: 15 }],
  ["claude-opus-4-8", { inputPerMTok: 5, outputPerMTok: 25 }],
  ["claude-opus-4-7", { inputPerMTok: 5, outputPerMTok: 25 }],
  ["claude-opus-4-6", { inputPerMTok: 5, outputPerMTok: 25 }],
  ["claude-fable-5", { inputPerMTok: 10, outputPerMTok: 50 }],
];

function pricingFor(modelId: string): ModelPricing | null {
  const normalized = modelId.toLowerCase().replace(/\./g, "-");
  for (const [pattern, pricing] of PRICING) {
    if (normalized.includes(pattern)) return pricing;
  }
  return null;
}

export interface UsageRecord {
  model: string;
  tier: string;
  scope: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  usd: number; // 0 when pricing for the model is unknown
  priced: boolean;
}

export function estimateUsd(args: {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
}): { usd: number; priced: boolean } {
  const p = pricingFor(args.model);
  if (!p) return { usd: 0, priced: false };
  const cacheRead = args.cacheReadTokens ?? 0;
  const cacheWrite = args.cacheWriteTokens ?? 0;
  // inputTokens from the AI SDK is the total; bill the uncached remainder at
  // full rate, cache reads at 0.1x, cache writes at 1.25x.
  const uncached = Math.max(0, args.inputTokens - cacheRead - cacheWrite);
  const usd =
    (uncached * p.inputPerMTok +
      cacheRead * p.inputPerMTok * 0.1 +
      cacheWrite * p.inputPerMTok * 1.25 +
      args.outputTokens * p.outputPerMTok) /
    1_000_000;
  return { usd, priced: true };
}

class CostLedger {
  private entries: UsageRecord[] = [];

  record(entry: Omit<UsageRecord, "usd" | "priced">): UsageRecord {
    const { usd, priced } = estimateUsd(entry);
    const full = { ...entry, usd, priced };
    this.entries.push(full);
    const cache =
      entry.cacheReadTokens || entry.cacheWriteTokens
        ? ` cache(r=${entry.cacheReadTokens},w=${entry.cacheWriteTokens})`
        : "";
    console.log(
      `[llm] tier=${entry.tier} model=${entry.model} in=${entry.inputTokens}${cache} out=${entry.outputTokens} ${
        priced ? `$${usd.toFixed(4)}` : "$? (unknown pricing)"
      }${entry.scope ? ` scope=${entry.scope}` : ""}`,
    );
    return full;
  }

  totalUsd(): number {
    return this.entries.reduce((sum, e) => sum + e.usd, 0);
  }

  byScope(): Map<string, { calls: number; usd: number }> {
    const map = new Map<string, { calls: number; usd: number }>();
    for (const e of this.entries) {
      const agg = map.get(e.scope) ?? { calls: 0, usd: 0 };
      agg.calls += 1;
      agg.usd += e.usd;
      map.set(e.scope, agg);
    }
    return map;
  }

  reset() {
    this.entries = [];
  }

  /** Print a per-scope + total summary (harnesses call this at the end). */
  printSummary(title = "LLM cost summary") {
    console.log(`\n=== ${title} ===`);
    for (const [scope, agg] of this.byScope()) {
      console.log(
        `  ${scope || "(unscoped)"}: ${agg.calls} calls, $${agg.usd.toFixed(4)}`,
      );
    }
    console.log(`  TOTAL: $${this.totalUsd().toFixed(4)}`);
  }
}

/** Process-wide ledger. Harness scripts reset() at start and printSummary() at end. */
export const ledger = new CostLedger();
