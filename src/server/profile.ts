import { BANDS, bandRank, type Band } from "./grading/types";
import type { CriterionFamily } from "./transcript";
import type { UnlockPath } from "./agent-profile";

/**
 * PM Profile aggregation (build plan §4.2). PURE computation over already-graded
 * attempts — no model calls. Rolls per-rep criterion bands up by family, builds
 * the style fingerprint, and derives the "counterpart read" from how the user
 * performed against each counterpart archetype (the agent's primary unlock path).
 *
 * internalScores (0-100, background-only) are used ONLY for internal ranking
 * here — never surfaced in the returned profile.
 */

/** One graded attempt, reduced to what the profile needs. */
export interface ProfileAttemptInput {
  repSlug: string;
  repTitle: string;
  /** the agent's counterpart archetype = its highest-sensitivity unlock path */
  counterpartType: UnlockPath["path"];
  counterpartName: string;
  criterionBands: { criterion: string; family: CriterionFamily; band: Band }[];
  style: {
    warmth: "relational" | "balanced" | "directive";
    structure: "improvisational" | "balanced" | "systematic";
    label: string;
    register: string;
    evidence: { turn: number; quote: string }[];
  };
  /** background-only, for internal ranking */
  internalScores: Record<string, number>;
}

export interface CompetencyMatrixEntry {
  family: CriterionFamily;
  band: Band;
  sampleCount: number;
}

export interface CounterpartReadEntry {
  counterpartType: UnlockPath["path"];
  agentName: string;
  band: Band;
  note: string;
}

export interface PMProfile {
  styleFingerprint: {
    warmth: "relational" | "balanced" | "directive";
    structure: "improvisational" | "balanced" | "systematic";
    label: string;
    perRep: {
      repSlug: string;
      repTitle: string;
      label: string;
      register: string;
      evidence: { turn: number; quote: string }[];
    }[];
  };
  competencyMatrix: CompetencyMatrixEntry[];
  counterpartRead: {
    strengths: CounterpartReadEntry[];
    gaps: CounterpartReadEntry[];
    signatureInsight: string;
  };
  focusPlan: { repSlug: string; repTitle: string; why: string }[];
}

const COUNTERPART_LABEL: Record<UnlockPath["path"], string> = {
  safety: "Safety-driven",
  evidence: "Evidence-driven",
  stakes: "Stakes-driven",
  directness: "Directness-driven",
};

function averageBand(ranks: number[]): Band {
  if (ranks.length === 0) return "Developing";
  const avg = ranks.reduce((a, b) => a + b, 0) / ranks.length;
  return BANDS[Math.max(0, Math.min(BANDS.length - 1, Math.round(avg)))];
}

/** Average of a rep's internal criterion scores (0-100). Ranking only. */
function repPerformance(a: ProfileAttemptInput): number {
  const vals = Object.values(a.internalScores);
  if (vals.length === 0) {
    // Fall back to band ranks scaled to 0-100 if internal scores are missing.
    const rankAvg =
      a.criterionBands.reduce((s, c) => s + bandRank(c.band), 0) /
      Math.max(1, a.criterionBands.length);
    return (rankAvg / (BANDS.length - 1)) * 100;
  }
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function mode<T>(items: T[], fallback: T): T {
  if (items.length === 0) return fallback;
  const counts = new Map<T, number>();
  for (const it of items) counts.set(it, (counts.get(it) ?? 0) + 1);
  let best = fallback;
  let bestN = 0;
  for (const [k, n] of counts) {
    if (n > bestN) {
      best = k;
      bestN = n;
    }
  }
  return best;
}

/** Build the full PM profile from graded attempts. Latest attempt per rep wins. */
export function buildPMProfile(attempts: ProfileAttemptInput[]): PMProfile {
  // Style fingerprint.
  const warmth = mode(
    attempts.map((a) => a.style.warmth),
    "balanced" as const,
  );
  const structure = mode(
    attempts.map((a) => a.style.structure),
    "balanced" as const,
  );
  const label = mode(
    attempts.map((a) => a.style.label),
    attempts[0]?.style.label ?? "Developing PM",
  );

  // Competency matrix: aggregate band per family across all attempts' criteria.
  const byFamily = new Map<CriterionFamily, number[]>();
  for (const a of attempts) {
    for (const c of a.criterionBands) {
      const arr = byFamily.get(c.family) ?? [];
      arr.push(bandRank(c.band));
      byFamily.set(c.family, arr);
    }
  }
  const competencyMatrix: CompetencyMatrixEntry[] = [...byFamily.entries()].map(
    ([family, ranks]) => ({
      family,
      band: averageBand(ranks),
      sampleCount: ranks.length,
    }),
  );

  // Counterpart read: performance per counterpart archetype.
  const perType = new Map<
    UnlockPath["path"],
    { agentName: string; perf: number[]; ranks: number[] }
  >();
  for (const a of attempts) {
    const entry = perType.get(a.counterpartType) ?? {
      agentName: a.counterpartName,
      perf: [],
      ranks: [],
    };
    entry.perf.push(repPerformance(a));
    for (const c of a.criterionBands) entry.ranks.push(bandRank(c.band));
    perType.set(a.counterpartType, entry);
  }

  const typeEntries = [...perType.entries()]
    .map(([counterpartType, v]) => ({
      counterpartType,
      agentName: v.agentName,
      band: averageBand(v.ranks),
      perf: v.perf.reduce((s, x) => s + x, 0) / Math.max(1, v.perf.length),
    }))
    .sort((a, b) => b.perf - a.perf);

  const strengths: CounterpartReadEntry[] = [];
  const gaps: CounterpartReadEntry[] = [];
  for (const t of typeEntries) {
    const entry: CounterpartReadEntry = {
      counterpartType: t.counterpartType,
      agentName: t.agentName,
      band: t.band,
      note: `${COUNTERPART_LABEL[t.counterpartType]} counterparts like ${t.agentName}`,
    };
    // Top third by performance → strength; bottom → gap; anything Solid+ counts
    // as a strength regardless of relative rank.
    if (bandRank(t.band) >= bandRank("Solid")) strengths.push(entry);
    else gaps.push(entry);
  }
  // Ensure at least the best is a strength and the worst a gap when we have >1.
  if (strengths.length === 0 && typeEntries.length > 0) {
    const best = typeEntries[0];
    strengths.push({
      counterpartType: best.counterpartType,
      agentName: best.agentName,
      band: best.band,
      note: `${COUNTERPART_LABEL[best.counterpartType]} counterparts like ${best.agentName}`,
    });
  }
  if (gaps.length === 0 && typeEntries.length > 1) {
    const worst = typeEntries[typeEntries.length - 1];
    if (!strengths.some((s) => s.counterpartType === worst.counterpartType)) {
      gaps.push({
        counterpartType: worst.counterpartType,
        agentName: worst.agentName,
        band: worst.band,
        note: `${COUNTERPART_LABEL[worst.counterpartType]} counterparts like ${worst.agentName}`,
      });
    }
  }

  const signatureInsight = buildSignatureInsight(strengths, gaps);

  // Focus plan: the two lowest-performing reps (their gaps), in reverse perf order.
  const ranked = [...attempts].sort((a, b) => repPerformance(a) - repPerformance(b));
  const seen = new Set<string>();
  const focusPlan: PMProfile["focusPlan"] = [];
  for (const a of ranked) {
    if (seen.has(a.repSlug)) continue;
    seen.add(a.repSlug);
    focusPlan.push({
      repSlug: a.repSlug,
      repTitle: a.repTitle,
      why: `Your ${COUNTERPART_LABEL[a.counterpartType].toLowerCase()} read is your biggest growth area — run ${a.counterpartName} again and focus on the moments where the conversation stalled.`,
    });
    if (focusPlan.length >= 2) break;
  }

  return {
    styleFingerprint: {
      warmth,
      structure,
      label,
      perRep: attempts.map((a) => ({
        repSlug: a.repSlug,
        repTitle: a.repTitle,
        label: a.style.label,
        register: a.style.register,
        evidence: a.style.evidence,
      })),
    },
    competencyMatrix,
    counterpartRead: { strengths, gaps, signatureInsight },
    focusPlan,
  };
}

/* ----------------------- Per-family progress (band timeline) ----------------------- */

export interface ProgressAttemptInput {
  completedAt: Date;
  criterionBands: { criterion: string; family: CriterionFamily; band: Band }[];
  internalScores: Record<string, number>;
}

export interface FamilyProgress {
  family: CriterionFamily;
  currentBand: Band;
  trend: "up" | "flat" | "down";
  /** band per attempt, oldest -> newest (bands only; no numbers surfaced) */
  points: Band[];
}

/**
 * Per-family band timeline with a trend arrow. The trend direction is computed
 * from the BACKGROUND internal scores (so it's more sensitive than bands alone),
 * but only bands are returned for display (build plan §5: "displaying bands only").
 */
export function buildFamilyProgress(attempts: ProgressAttemptInput[]): FamilyProgress[] {
  const ordered = [...attempts].sort(
    (a, b) => a.completedAt.getTime() - b.completedAt.getTime(),
  );
  const families = new Set<CriterionFamily>();
  for (const a of ordered) for (const c of a.criterionBands) families.add(c.family);

  const result: FamilyProgress[] = [];
  for (const family of families) {
    const points: Band[] = [];
    const internalSeries: number[] = [];
    for (const a of ordered) {
      const crits = a.criterionBands.filter((c) => c.family === family);
      if (crits.length === 0) continue;
      points.push(averageBand(crits.map((c) => bandRank(c.band))));
      const scores = crits
        .map((c) => a.internalScores[c.criterion])
        .filter((n): n is number => typeof n === "number");
      if (scores.length > 0) {
        internalSeries.push(scores.reduce((s, n) => s + n, 0) / scores.length);
      }
    }
    if (points.length === 0) continue;

    // Trend: compare the latest internal score to the mean of prior ones.
    let trend: "up" | "flat" | "down" = "flat";
    if (internalSeries.length >= 2) {
      const latest = internalSeries[internalSeries.length - 1];
      const prior = internalSeries.slice(0, -1);
      const priorMean = prior.reduce((s, n) => s + n, 0) / prior.length;
      const delta = latest - priorMean;
      if (delta > 4) trend = "up";
      else if (delta < -4) trend = "down";
    }

    result.push({
      family,
      currentBand: points[points.length - 1],
      trend,
      points,
    });
  }
  return result;
}

function buildSignatureInsight(
  strengths: CounterpartReadEntry[],
  gaps: CounterpartReadEntry[],
): string {
  const parts: string[] = [];
  if (strengths.length > 0) {
    const s = strengths[0];
    parts.push(
      `${COUNTERPART_LABEL[s.counterpartType]} people open up for you naturally — ${s.agentName} is where you're at your best.`,
    );
  }
  if (gaps.length > 0) {
    const g = gaps[0];
    parts.push(
      `${COUNTERPART_LABEL[g.counterpartType]} people are your gap: ${g.agentName} didn't fully land, and that's the read to sharpen next.`,
    );
  }
  if (parts.length === 0) return "Run a few more reps to build your counterpart read.";
  return parts.join(" ");
}
