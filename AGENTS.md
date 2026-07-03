<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# ScrumLabs v2 — project rules

"LeetCode for PM interviews": bounded, replayable AI practice scenarios ("reps")
with rubric-anchored coaching. v1 scope is ONE rep ("The Slipping Standup")
end to end. See README.md for setup.

## Architecture invariants
- **Single LLM abstraction**: every model call goes through `llm.complete` /
  `llm.completeStructured` in `src/server/llm.ts`. Never call a provider SDK
  elsewhere. Tiers: `agent` (cheap/fast, roleplay turns) and `coach`
  (strongest, grading). Provider chosen by `LLM_PROVIDER` env var.
- **Turn budget is enforced server-side** in `attempt.sendTurn`
  (`src/server/routers/_app.ts`); when turns run out the attempt auto-advances
  to grading. Never trust the client for turn counts.
- **Grader credibility rule** (`src/server/grader.ts`): feedback must cite
  verbatim quotes from the user's actual turns; citations are verified
  server-side and retried once. Do not weaken this — it is the product.
- **Rails UX rule**: the runner UI must always show (1) where the user is,
  (2) the current objective, (3) turns remaining. v1 of this product failed
  because users felt lost; do not remove the rails.
- Guest-first: users get an auto-created guest session on first mutation
  (`ensureUserProcedure`); no login wall before a rep.

## Stack notes
- Next 16 (App Router, Turbopack) + React 19 + tRPC v11 + Prisma 7 + Postgres.
- Prisma 7: connection config lives in `prisma.config.ts` (not schema);
  runtime client needs the `@prisma/adapter-pg` driver adapter; generated
  client is at `src/generated/prisma` (gitignored? no — committed via generate).
- AI SDK v7: `generateText` + `Output.object({schema})` for structured output;
  system prompts use the `instructions` param (not `system`).
- Model IDs: direct Anthropic API uses dashes (`claude-opus-4-8`);
  Vercel AI Gateway slugs use dots (`anthropic/claude-opus-4.8`). Both appear
  in `src/server/llm.ts` on purpose.
- Local Postgres 15 via Homebrew, db `scrumlabs`. `npm run db:migrate`,
  `npm run db:seed`.
