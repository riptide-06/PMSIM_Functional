@AGENTS.md

# Build state (maintained per master build plan — update after every phase)

## Build status: ALL FOUR GATES GREEN (Phases 1-4 complete).
See PHASE_REPORT_1..4.md for per-phase writeups and gate evidence. Summary:
- Phase 1 (Gate 1): grader v2 (4-pass, no numbers, cited bands), cost governor,
  agent resistance model, score card. Calibration 19/19 dev + prod.
- Phase 2 (Gate 2): Marcus + Priya as pure seed data (diff-proven), self-play
  harness green, calibration extended to 12 transcripts.
- Phase 3 (Gate 3): placement assessment (Amanda→Marcus→Priya, no mid-flow
  grades, resumable, 7-day expiry), PM profile (style fingerprint, counterpart
  read, competency matrix, focus plan), outcomes + telemetry.
- Phase 4 (Gate 4): rep library, per-family band-trend progress, daily rep +
  streak, cohort layer (/cohort/[code]), share cards.

## Verification scripts (all no-HTTP or scripted-HTTP; some cost tokens)
- `calibration/run.ts` — grader regression (19 assertions / 12 transcripts).
  Dev: `LLM_COACH_MODE=dev npx tsx calibration/run.ts`. Prod: drop the env var.
- `scripts/self-play.ts` — synthetic personas vs live agents + grading.
- `scripts/gate3-assessment.ts` — full assessment via `appRouter.createCaller`
  (fresh Prisma client — avoids the stale-dev-server-client gotcha).
- `scripts/gate4-retention.ts` — streak/daily/cohort/telemetry (no LLM, $0).
- `scripts/e2e-rep.ts`, `scripts/e2e-assessment.ts` — HTTP-stack e2e (need a
  freshly-restarted dev server after migrations).

## IMPORTANT gotcha: after ANY schema change on this machine
Run `npx prisma generate` AND restart the dev server — a long-running
`next dev` caches its Prisma client and won't see new models/columns, causing
"Cannot read properties of undefined (reading '<model>')". Standalone tsx
scripts get a fresh client and are unaffected.

## Architecture (as of Phase 1)
- **Single LLM abstraction** (`src/server/llm.ts`): `llm.complete` /
  `completeStructured`, tiers `agent` (Haiku-class) and `coach`. Coach splits
  by `LLM_COACH_MODE`: `dev` (Sonnet, all iteration) / `final` (Opus, default,
  gate validation). Every call flows through the cost ledger.
- **Cost governor** (`src/server/cost.ts`): per-call model/tokens/USD logging,
  scoped ledger, per-run summaries, `--max-usd` enforcement in harnesses.
- **Grading pipeline v2** (`src/server/grading/`): 4 passes —
  style (agent) → outcome (coach + deterministic) → counterpart trajectory
  (agent, observable-only) → competency (coach, banded/cited/style-matched).
  `src/server/grader.ts` is the thin persistence-shaping layer producing the
  no-numbers score card + background internal scores. Verbatim citations
  verified server-side, retried once, then degraded (never fabricated).
- **Characters are seed data** (`src/server/agent-profile.ts`,
  `prisma/seed-data/`): resistance level, unlock paths (sensitivity 0-3),
  tells, counterpart_signal_spec, exit conditions, humanization. One generic
  engine (`src/server/agent.ts`) renders any profile. Adding a character = new
  seed module registered in `prisma/seed-data/index.ts`; no engine code.
- **Score card** (`src/components/score-card.tsx`): headline, style line,
  "how it landed" trajectory, per-criterion bands, style-matched suggestions,
  confidence flags, focus line. Zero numbers. Share OG card + history page:
  bands only.
- **Turn budget** enforced server-side in `attempt.sendTurn`
  (`src/server/routers/_app.ts`); exhaustion auto-advances to grading.
- Guest-first auth (`ensureUserProcedure`, `sl_session` JWT cookie).

## Schema (Prisma 7, migration `grader_v2_resistance_model`)
- `User`, `MagicLinkToken` — unchanged.
- `Rep`: + `type` enum (`CONVERSATION` | `ARTIFACT`-reserved); `rubric` JSON
  criteria now carry a `family` (discovery/listening/action/prioritization/
  pressure_comm).
- `Agent`: structured profile fields (personality, scene, hiddenTruth,
  resistanceLevel, unlockPaths, tells, counterpartSignalSpec, exitConditions,
  humanization). `systemPromptTemplate` removed.
- `RepAttempt`: + `styleProfile`, `trajectory`, `criterionBands`,
  `internalScores` (all JSON; internalScores is background-only, never
  rendered). Legacy `scores`/`overallScore` retained but unused by the UI.

## Commands
- Dev: `npm run dev -- -p 3001` (port 3000 occupied on this machine).
- Migrate: `npm run db:migrate` (interactive; feed `y` for destructive drops).
- Seed: `npm run db:seed`.
- Regenerate Prisma client after schema edits: `npx prisma generate`.
- E2E smoke (needs running dev server, costs tokens): `npx tsx scripts/e2e-rep.ts`.
- Calibration (dev): `LLM_COACH_MODE=dev npx tsx calibration/run.ts --max-usd 1.50`.
- Calibration (final/prod validation): `npx tsx calibration/run.ts`.
- Gate 1 original re-grade: `npx tsx calibration/gate1-original.ts`.

## Key decisions
- Calibration harness is the grader regression suite; iterate grader prompts
  against it on dev, validate on final. Assertions are keyword proxies over
  grader prose — broaden synonym lists rather than weaken intent.
- Amanda's disclosure ladder is encoded in the generic engine and decoded by
  the trajectory pass — the two are designed as a matched pair.
