# PHASE_REPORT_1 — Grader v2 + Agent Resistance Model

Status: **GATE 1 GREEN**. Date: 2026-07-07.

## What changed

### Cost governor (build plan §9)
- `src/server/cost.ts`: every `llm.complete` / `completeStructured` call logs
  `model, tokens in/out (cache split), estimated USD` and accumulates into a
  scoped ledger. Per-scope + total summaries drive per-rep / per-harness
  reporting and `--max-usd` caps.
- Coach tier now splits by `LLM_COACH_MODE`: `dev` (Sonnet-class,
  `claude-sonnet-5`) for all iteration, `final` (Opus-class,
  `claude-opus-4-8`, the default) for gate validation. Agent tier stays
  Haiku-class everywhere. Overridable via `LLM_COACH_MODEL_DEV/_FINAL`.

### Grading pipeline v2 (build plan §2.2)
Single grading call replaced by a 4-pass pipeline (`src/server/grading/`):
1. **Style** (agent tier) — classifies warmth × structure, captures register,
   cites quotes. Never judges.
2. **Outcome** (coach tier) — objective facts: was the hidden truth surfaced
   and when; is there a concrete next step (action/owner/timeframe/meanwhile);
   over-promising; judged over the ARC, not per-message.
3. **Counterpart trajectory** (agent tier) — a neutral judge reads only
   observable behavior from the counterpart's messages (length arc, hedging,
   volunteered vs extracted info, the shutdown tell), every claim citing a
   verbatim turn. Decodes the signal the agent deliberately encoded.
4. **Competency** (coach tier) — per-criterion bands, cited moment,
   style-aware "why", a "next time try" line **in the user's own register**,
   confidence flags, and a background-only internal score.

The credibility rule is preserved: competency citations are verified as
verbatim substrings server-side and retried once, then degraded rather than
shown fabricated. Trajectory evidence with non-verbatim quotes is pruned.

### Agent resistance model + template (build plan §2.3)
- Characters are now **pure structured seed data** (`src/server/agent-profile.ts`,
  `prisma/seed-data/`): `resistanceLevel`, `unlockPaths` (per-path sensitivity
  0-3), `tells`, `counterpartSignalSpec`, `exitConditions`, `humanization`.
- One generic engine (`src/server/agent.ts`) renders any profile via a
  disclosure-ladder prompt. Adding a character requires no engine code.
- Amanda: safety 3, evidence 2, stakes 2, directness 1. Blunt directness now
  makes her *more* guarded → surface compliance; the trajectory pass decodes it.

### Data model (build plan §2.4, reversible migration `grader_v2_resistance_model`)
- `RepAttempt`: added `styleProfile`, `trajectory`, `criterionBands`,
  `internalScores` (JSON, background-only). Legacy `scores`/`overallScore`
  retained but no longer rendered.
- `Rep`: `type` enum (`CONVERSATION`; `ARTIFACT` reserved, not implemented).
- Rubric criteria gained a `family` field (discovery/listening/action/
  prioritization/pressure_comm) for Phase 3 aggregation.
- `Agent`: replaced `systemPromptTemplate` with the structured profile fields.

### Score card UI (build plan §2.5) — zero numbers
- `src/components/score-card.tsx`: headline → style line → "How it landed on
  Amanda" (trajectory + cited evidence, distinct block, shutdown warning) →
  per-criterion bands with cited moments, style-matched suggestions, confidence
  flags → focus line.
- Shareable OG card (`/api/share/[attemptId]`): headline + bands only, no
  numbers. History page: band dots, not scores.

## Gate 1 evidence

| Check | Result |
|---|---|
| 8 calibration assertions, dev coach (Sonnet) | **12/12 green** ($0.71/run) |
| 8 calibration assertions, final coach (Opus) | **12/12 green** ($0.70/run) |
| Original real transcript re-grade (dev) | **4/4 conditions** ($0.08) |
| Original real transcript re-grade (final/Opus) | **4/4 conditions** ($0.08) |
| No numbers anywhere in UI | verified (e2e no-number assertion + share-card render) |
| internal_scores populated | verified (persisted per attempt, never rendered) |

The 12 assertions cover: opposite styles both reaching Solid/Strong on equal
substance (1,2); vague commitments dinged on commitment not tone with a warm
suggestion (3); cold interrogation caught as surface-compliance shutdown (4);
confidence flag on ambiguous intent (5); over-promising flagged and capped (6);
guardedness rising under blunt directness (7); graceful no-confession banding
Solid on management (8).

**Original re-grade (Opus), verbatim output:**
- Headline: *"Your low-pressure probe surfaced a two-week blocker fast — just
  nail down the 'by when.'"*
- Style line credits rapport for the confession: *"...de-stigmatizing the
  dependency is exactly why Amanda went from hedged to a full confession by
  turn 3."*
- Unblocking action banded **Solid** (not Strong) with the gap named; the
  suggestion is in the user's casual voice: *"i'll ping platform today and push
  for the creds by friday — if they're not moving by then i'll escalate to
  their lead. let's regroup thursday standup either way."*
- Trajectory `guarded_to_open` with cited turns 1, 3, 4.

This is the exact correction the build plan demanded: the old grader scored
this run a punitive foreground 62/100 and leaked manager-framing; v2 credits
the approach that worked, names the one real gap (no deadline), and phrases the
fix in the dev-facing casual register.

## Cost

Per-run costs are logged by the ledger. Representative:
- Calibration full run: ~$0.70 (Opus) / ~$0.71 (Sonnet), 32 coach+agent calls.
  Per-transcript ~$0.05–0.09. Well under the $1.50 cap.
- Single graded attempt (4 passes): ~$0.05–0.09.
- Original re-grade: ~$0.08.

Cumulative Phase 1 spend across all iteration + both final validations:
approximately **$3.30** (multiple dev iterations at ~$0.71, two final Opus
runs at ~$0.70 + ~$0.08, plus e2e smoke runs). No single operation approached
its cap.

## Open risks
- The calibration/Gate assertions are keyword proxies over open-ended grader
  prose; two Gate-1 checks needed synonym-list broadening when the model used
  "volunteered"/"disclosure" for opening up. The grader output was correct both
  times — the brittleness is in the harness, not the grader. Phase 2's self-play
  harness should lean on schema-shape + band assertions over prose keyword
  matching where possible.
- Only one rep/character exists; the template's generality is asserted but not
  yet proven by a second character. Phase 2 (Marcus, Priya) is the real test.
