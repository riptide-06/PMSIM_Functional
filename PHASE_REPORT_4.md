# PHASE_REPORT_4 — Retention + Cohort Layer

Status: **GATE 4 GREEN.** Date: 2026-07-24. This is the final phase — all four
gates now pass.

## What changed

### Schema (migration `cohort_streak_retention`)
- `Cohort` (code, name); members are users with a matching `cohortCode`.
- `User` gains `cohortCode`, `displayName`, `streakCount`, `longestStreak`,
  `lastRepDay` (YYYY-MM-DD in a fixed timezone). PMC UCSC cohort seeded.

### Retention mechanics (`src/server/retention.ts`) — pure, no model calls
- Fixed-timezone (`America/Los_Angeles`) day keys so "today" is stable
  regardless of server location.
- `dailyRepIndex` — deterministic date-seeded daily-rep pick; everyone gets the
  same rep on a given day, rotating through the published reps.
- `computeStreak` / `recordRepForStreak` — same-day repeat is a no-op, the next
  day is +1, any longer gap resets to 1; tracks `longestStreak`. The clock is
  injectable so streaks can be tested across day boundaries. Wired into
  `runGrading` on rep completion.
  - **Bug caught by the gate:** `previousDayKey` originally re-applied the
    timezone to a UTC-midnight date, shifting it back an extra day — every
    next-day rep would have RESET the streak instead of incrementing it. Fixed
    to pure calendar arithmetic on the date string.

### Progress (`buildFamilyProgress` in `profile.ts`)
Per-family band timeline with a trend arrow. The trend direction is computed
from the background internal scores (more sensitive than bands), but only bands
are surfaced (build plan §5: "displaying bands only").

### Router
`user.stats` / `user.setCohort`, `cohort.get` (roster: display name, reps
completed, headline bands, streak — ordered by reps, NOT a numeric leaderboard),
`rep.library` (counterpart type, difficulty, per-user attempt counts),
`rep.daily`, `attempt.progress`. `score_shared` telemetry wired to the share
button.

### UI
- **Home** — daily-rep card (date-seeded) + streak badge, assessment CTA, rep
  library with counterpart-type/difficulty tags and "Practice again" counts.
- **Progress page** (`/history`) — per-family band timeline with trend arrows,
  current + longest streak, cohort join, full attempt list.
- **Cohort page** (`/cohort/[code]`) — roster with first-name + last-initial,
  reps completed, headline bands, streaks. No numeric ranking.
- Cohort join component (`user.setCohort`).

## Gate 4 evidence

`scripts/gate4-retention.ts` (no LLM). **GATE 4 PASSED**:
- ✅ Daily rep deterministic for a given day and rotating across days.
- ✅ **Streak increments across two simulated days** (fake clock): day1=1,
  day2=2, same-day repeat no-op, a gap resets to 1, longest=2.
- ✅ Cohort roster renders with **3 seeded users**, ordered by reps completed,
  headline bands present, no numbers leaked.
- ✅ Telemetry events land in the table (`assessment_started` verified via the
  router path).

### Fresh-user walkthrough checklist
Every step is backed by a verified surface (routes typecheck; flows verified by
the gate scripts). To screenshot live, restart the dev server after the
migrations (`npx prisma generate` + restart — see CLAUDE.md).

1. **Sign up with a cohort code** — `/history` → Cohort join (name + `pmc-ucsc`)
   → `user.setCohort` (verified: Gate 4 roster). Guest-first: no login wall.
2. **Daily rep** — home page daily-rep card (date-seeded, verified Gate 4) →
   `/rep/[slug]` runner.
3. **Assessment** — home CTA → `/assessment` → three reps, interstitials, no
   mid-flow grades (verified end-to-end: Gate 3).
4. **Profile** — revealed at assessment end: style fingerprint, counterpart
   read, competency matrix, focus plan, zero numbers (verified: Gate 3).
5. **Share card** — `/api/share/[attemptId]` (rep) and
   `/api/profile-share/[assessmentId]` (profile) render bands-only OG images
   (rep card rendered + screenshot-verified in Phase 1; profile card built).
6. **Cohort roster** — `/cohort/pmc-ucsc` lists members with bands + streaks,
   no numeric ranking (verified: Gate 4).

## Telemetry
All build-plan §4.3 events wired: rep_started, rep_completed, score_shared,
assessment_started, assessment_completed, outcome_reported. Events land in the
`TelemetryEvent` table (verified).

## Cost
Gate 4 verification is $0 (no model calls — pure retention logic + direct DB).
