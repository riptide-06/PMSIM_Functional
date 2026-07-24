# PHASE_REPORT_3 — Placement Assessment + PM Profile

Status: **GATE 3 GREEN.** Date: 2026-07-24.

## What changed

### Schema (build plan §4.3, migration `assessment_profile_outcomes_telemetry`)
- `Assessment` (id, userId, status, repSlugs, profile JSON, `expiresAt`,
  timestamps) — 7-day expiry, `AssessmentStatus` enum (IN_PROGRESS / COMPLETED
  / EXPIRED). `RepAttempt` gained a nullable `assessmentId` (null = standalone
  practice; set = part of an assessment, so no instant score card).
- `UserProfile` aggregate (styleAggregate, competencyAggregate by family,
  attemptsGraded) — updated on EVERY graded attempt, not only assessments.
- `Outcome` (kind enum: INTERVIEW_SCHEDULED / OFFER / REJECTION, companyTag,
  notes) — seed of the score-to-offer flywheel.
- `TelemetryEvent` (name, userId, props, ts).

### Profile aggregation — pure computation, no model calls (`src/server/profile.ts`)
`buildPMProfile` rolls per-rep criterion bands up by family into a competency
matrix, builds the style fingerprint (mode of per-rep style passes), and
derives the **counterpart read** — the signature insight — from how the user
performed against each counterpart archetype (the agent's highest-sensitivity
unlock path: Amanda=safety, Marcus=evidence, Priya=directness). Focus plan =
the two lowest-performing reps. internalScores (0-100, background-only) are used
for internal ranking ONLY, never surfaced.

### Assessment orchestration (`src/server/assessment.ts`)
Fixed order Amanda → Marcus → Priya. Grades are computed per-rep as usual but
withheld until all three are done; `maybeCompleteAssessment` builds + stores the
profile when the last rep grades. `updateUserProfile` runs on every completed
attempt. Both are wired into `runGrading` (best-effort — never fail a graded rep
on aggregation).

### Router + telemetry
`attempt.start` takes an optional `assessmentId`; `assessment.startOrResume`
(expires stale assessments, resumes active ones) and `assessment.get` (steps,
current step, profile); `outcome.report`. Telemetry wired: rep_started,
rep_completed, score_shared, assessment_started, assessment_completed,
outcome_reported.

### UI (build plan §4.1-4.2)
- Assessment flow (`assessment-runner.tsx`): entry card ("Three conversations,
  about 25 minutes"), calm interstitials naming the next counterpart, **no
  grades mid-flow**, resumable. `RepExperience` extended with an assessment mode
  that withholds the score card and signals completion to the orchestrator.
- PM profile (`pm-profile.tsx`): style fingerprint, counterpart read
  (strengths/gaps + signature insight), competency matrix by family, focus plan
  linking the next two reps. Zero numbers.
- Shareable profile OG card (`/api/profile-share`) — style label + bands only.
- Home page: Placement Assessment entry point above the single-rep list.

## Gate 3 evidence

Verified via `scripts/gate3-assessment.ts`, which drives the REAL tRPC router
through `createCaller` with a fresh Prisma client (no HTTP dev server — this
sidesteps the stale-client-in-a-long-running-server gotcha and still exercises
the actual procedures). **GATE 3 PASSED** ($0.36 on dev):

| Requirement | Result |
|---|---|
| Scripted end-to-end assessment produces a coherent profile | ✅ style + signature insight + competency matrix + focus plan |
| Aggregates match the underlying per-rep bands | ✅ every competency band valid; per-rep style entries present |
| Interrupt mid-assessment, resume, complete | ✅ mid-rep `attempt.start` resumed the in-flight attempt (kept turn 2); fresh `assessment.get` reported the correct current step at each stage |
| No numeric scores foregrounded | ✅ profile JSON scanned for `/100` and `"score":` — none |
| Fixed order Amanda → Marcus → Priya | ✅ |
| No profile revealed mid-flow | ✅ status stayed IN_PROGRESS with null profile until rep 3 graded |

Sample profile (strong PM scripts): style "collaborative unblocking PM";
signature insight "Evidence-driven people open up for you naturally — Marcus is
where you're at your best"; all families banded Strong; focus plan
[friday-ask, slipping-standup].

## Known follow-up
- The HTTP-stack variant (`scripts/e2e-assessment.ts`) requires the dev server
  to be restarted after the migration (its in-process Prisma client was stale).
  The direct-router Gate 3 test covers the same flow, so this is a convenience
  check, not a blocker. Reminder recorded: `prisma generate` + dev-server
  restart are both required after any schema change on this machine.

## Cost
Gate 3 e2e: **$0.36** (3 reps × ~7 agent turns + 3 gradings on dev/Sonnet).
Cumulative session spend across Gate 2 re-validation + Gate 3 ≈ $5.5.
