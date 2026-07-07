@AGENTS.md

# Build state (maintained per master build plan — update after every phase)

## Verified current state (Phase 0, 2026-07-07)
- Full scripted rep runs green end to end via `npx tsx scripts/e2e-rep.ts`
  (requires dev server: `npm run dev -- -p 3001`; port 3000 is occupied on
  this machine). Exercises: guest session creation, 6-turn loop, server-side
  budget rejection, grading, verbatim-citation verification.
- Deltas vs. the master plan's assumed state:
  - Auth is guest-first (auto guest user + `sl_session` JWT cookie on first
    mutation via `ensureUserProcedure`); email magic link is optional and
    only for claiming history. Keep as is.
  - No Redis anywhere in this repo. Nothing needs it.
  - Amanda's v1 "disclosure ladder" prompt can jump two levels in one turn
    (observed: level 0 → 2 on turn 2). Superseded by the Phase 1 resistance
    model.
- Schema today: User, MagicLinkToken, Rep, Agent, RepAttempt
  (prisma/schema.prisma). One seeded rep `slipping-standup` + Amanda
  (prisma/seed.ts).

## Key paths
- `src/server/llm.ts` — single LLM abstraction (tiers: agent | coach)
- `src/server/agent.ts` — agent turn generation from Agent record
- `src/server/grader.ts` — grading + server-side citation verification
- `src/server/routers/_app.ts` — turn loop, budget enforcement, grading kick
- `prisma/seed.ts` — reps + agents as seed data
- `scripts/e2e-rep.ts` — scripted E2E smoke (costs real tokens)
