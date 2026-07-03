# ScrumLabs v2

**LeetCode for PM interviews.** Practice short, bounded AI scenarios ("reps") and
get rubric-anchored coaching that quotes your own words back to you.

v1 ships exactly one rep — **The Slipping Standup**: you're the PM, Amanda (backend
engineer) is being vague about why the payments integration slipped, and you have
6 messages to find the real reason and agree on a next step.

## Stack

Next.js 16 (App Router) · React 19 · tRPC v11 · Prisma 7 · Postgres · AI SDK v7

## Setup

1. **Postgres** (local, Homebrew):

   ```bash
   brew services start postgresql@15
   createdb scrumlabs
   ```

2. **Env** — copy the template and fill in:

   ```bash
   cp .env.example .env
   ```

   Required: `DATABASE_URL`, `SESSION_SECRET`, and an LLM key.
   `LLM_PROVIDER` is `anthropic` (default) | `openai` | `gateway`;
   set the matching `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` / `AI_GATEWAY_API_KEY`.
   Optional per-tier overrides: `LLM_AGENT_MODEL`, `LLM_COACH_MODEL`.

3. **Migrate + seed**:

   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   ```

4. **Run**:

   ```bash
   npm run dev
   ```

## How it works

- `src/server/llm.ts` — the single LLM abstraction. Two tiers: `agent`
  (cheap/fast — plays Amanda) and `coach` (strongest — grades the transcript).
- `src/server/routers/_app.ts` — the turn loop. The 6-message budget is enforced
  server-side; when it runs out the attempt auto-advances to grading.
- `src/server/grader.ts` — rubric-anchored grading. Every criterion gets a score,
  a **verbatim quote** from your transcript (verified server-side), and the
  concrete line a strong PM would have said instead.
- `src/app/rep/[slug]` — the rep runner: persistent rails (title, objective,
  turns remaining), clean transcript, one input.
- Magic-link auth is optional; first-timers run as guests and can claim their
  history later (dev mode logs the link to the server console instead of email).
- `GET /api/share/[attemptId]` — shareable score-card image (`next/og`).
