import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createMagicLink } from "../auth";
import { gradeAttempt, type ScoreCard } from "../grader";
import { generateAgentReply } from "../agent";
import { parseAgentProfile } from "../agent-profile";
import { parseRubric, parseTranscript, type TranscriptEntry } from "../transcript";
import { ensureUserProcedure, publicProcedure, router, sessionProcedure } from "../trpc";
import type { Context } from "../trpc";
import { logEvent } from "../telemetry";
import {
  ASSESSMENT_REP_SLUGS,
  ASSESSMENT_TTL_DAYS,
  maybeCompleteAssessment,
  updateUserProfile,
} from "../assessment";

const MAX_MESSAGE_LENGTH = 2000;

function attemptView(attempt: {
  id: string;
  status: string;
  transcript: unknown;
  userTurns: number;
  feedback: unknown;
  completedAt: Date | null;
}) {
  return {
    id: attempt.id,
    status: attempt.status,
    transcript: parseTranscript(attempt.transcript),
    userTurns: attempt.userTurns,
    // Grader v2: feedback is the no-numbers score card.
    feedback: attempt.feedback as ScoreCard | null,
    completedAt: attempt.completedAt,
  };
}

interface GradableRep {
  scenarioSetup: string;
  objective: string;
  userRole: string;
  rubric: unknown;
  goldExemplar: string;
  turnBudget: number;
  agents: Parameters<typeof parseAgentProfile>[0][];
}

/** Grade the attempt and persist results. Caller must have set status GRADING. */
async function runGrading(
  ctx: Context,
  attemptId: string,
  rep: GradableRep,
  transcript: TranscriptEntry[],
) {
  try {
    const agentRow = rep.agents[0];
    if (!agentRow) throw new Error("rep has no agent to grade against");
    const grade = await gradeAttempt({
      scenarioSetup: rep.scenarioSetup,
      objective: rep.objective,
      userRole: rep.userRole,
      rubric: parseRubric(rep.rubric),
      goldExemplar: rep.goldExemplar,
      agent: parseAgentProfile(agentRow),
      transcript,
      turnBudget: rep.turnBudget,
      scope: attemptId,
    });
    const updated = await ctx.prisma.repAttempt.update({
      where: { id: attemptId },
      data: {
        status: "COMPLETED",
        feedback: JSON.parse(JSON.stringify(grade.scoreCard)),
        styleProfile: JSON.parse(JSON.stringify(grade.styleProfile)),
        trajectory: JSON.parse(JSON.stringify(grade.trajectory)),
        criterionBands: JSON.parse(JSON.stringify(grade.criterionBands)),
        internalScores: grade.internalScores,
        completedAt: new Date(),
      },
    });

    logEvent("rep_completed", updated.userId, {
      repId: updated.repId,
      attemptId,
      assessmentId: updated.assessmentId,
    });
    // Post-grade aggregation is best-effort — never fail a graded rep on it.
    try {
      await updateUserProfile(updated.userId);
      if (updated.assessmentId) {
        await maybeCompleteAssessment(updated.assessmentId);
      }
    } catch (aggErr) {
      console.error("[assessment] post-grade aggregation failed:", aggErr);
    }
    return updated;
  } catch (err) {
    // Grading failed — put the attempt back so the user can retry.
    await ctx.prisma.repAttempt.update({
      where: { id: attemptId },
      data: { status: "IN_PROGRESS" },
    });
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Grading failed — please try again.",
      cause: err,
    });
  }
}

export const appRouter = router({
  auth: router({
    me: publicProcedure.query(async ({ ctx }) => {
      if (!ctx.userId) return null;
      const user = await ctx.prisma.user.findUnique({
        where: { id: ctx.userId },
        select: { id: true, email: true, isGuest: true },
      });
      return user;
    }),
    requestMagicLink: publicProcedure
      .input(z.object({ email: z.string().email().max(320) }))
      .mutation(async ({ ctx, input }) => {
        const email = input.email.toLowerCase();
        const { link, isDev } = await createMagicLink(email, ctx.userId);
        return {
          sent: true,
          // Dev convenience only — no SMTP in v1. Never returned in prod.
          devLink: isDev ? link : null,
        };
      }),
  }),

  rep: router({
    list: publicProcedure.query(({ ctx }) =>
      ctx.prisma.rep.findMany({
        select: {
          id: true,
          slug: true,
          title: true,
          userRole: true,
          objective: true,
          turnBudget: true,
        },
      }),
    ),
    bySlug: publicProcedure
      .input(z.object({ slug: z.string() }))
      .query(async ({ ctx, input }) => {
        const rep = await ctx.prisma.rep.findUnique({
          where: { slug: input.slug },
          select: {
            id: true,
            slug: true,
            title: true,
            scenarioSetup: true,
            userRole: true,
            objective: true,
            turnBudget: true,
            agents: { select: { name: true, role: true } },
            // rubric criteria names are shown to the user (transparency);
            // descriptions/weights and goldExemplar stay hidden.
            rubric: true,
          },
        });
        if (!rep) throw new TRPCError({ code: "NOT_FOUND" });
        const rubric = parseRubric(rep.rubric).map((r) => r.criterion);
        return { ...rep, rubric };
      }),
  }),

  attempt: router({
    start: ensureUserProcedure
      .input(
        z.object({
          repId: z.string(),
          // When present, this attempt is part of a placement assessment.
          assessmentId: z.string().optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const rep = await ctx.prisma.rep.findUnique({ where: { id: input.repId } });
        if (!rep) throw new TRPCError({ code: "NOT_FOUND" });

        // If tied to an assessment, verify it's the caller's and still active.
        if (input.assessmentId) {
          const assessment = await ctx.prisma.assessment.findUnique({
            where: { id: input.assessmentId },
            select: { userId: true, status: true, expiresAt: true },
          });
          if (
            !assessment ||
            assessment.userId !== ctx.userId ||
            assessment.status !== "IN_PROGRESS" ||
            assessment.expiresAt < new Date()
          ) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Assessment not active" });
          }
        }

        // Resume an in-flight attempt instead of stacking new ones.
        const existing = await ctx.prisma.repAttempt.findFirst({
          where: {
            userId: ctx.userId,
            repId: rep.id,
            status: "IN_PROGRESS",
            assessmentId: input.assessmentId ?? null,
          },
          orderBy: { createdAt: "desc" },
        });
        if (existing) return attemptView(existing);

        const attempt = await ctx.prisma.repAttempt.create({
          data: {
            userId: ctx.userId,
            repId: rep.id,
            assessmentId: input.assessmentId,
          },
        });
        logEvent("rep_started", ctx.userId, {
          repId: rep.id,
          attemptId: attempt.id,
          assessmentId: input.assessmentId,
        });
        return attemptView(attempt);
      }),

    get: sessionProcedure
      .input(z.object({ attemptId: z.string() }))
      .query(async ({ ctx, input }) => {
        const attempt = await ctx.prisma.repAttempt.findUnique({
          where: { id: input.attemptId },
          include: {
            rep: {
              select: {
                id: true,
                slug: true,
                title: true,
                objective: true,
                turnBudget: true,
                goldExemplar: true,
              },
            },
          },
        });
        if (!attempt || attempt.userId !== ctx.userId) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        return {
          ...attemptView(attempt),
          rep: {
            ...attempt.rep,
            // The gold exemplar is only revealed after completion.
            goldExemplar:
              attempt.status === "COMPLETED" ? attempt.rep.goldExemplar : null,
          },
        };
      }),

    sendTurn: sessionProcedure
      .input(
        z.object({
          attemptId: z.string(),
          message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const attempt = await ctx.prisma.repAttempt.findUnique({
          where: { id: input.attemptId },
          include: { rep: { include: { agents: true } } },
        });
        if (!attempt || attempt.userId !== ctx.userId) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        if (attempt.status !== "IN_PROGRESS") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Rep is not in progress" });
        }
        const rep = attempt.rep;
        const agent = rep.agents[0];
        if (!agent) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

        // Server-side turn budget enforcement.
        if (attempt.userTurns >= rep.turnBudget) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Turn budget exhausted" });
        }

        const turn = attempt.userTurns + 1;
        const transcript = parseTranscript(attempt.transcript);
        transcript.push({ role: "user", name: "You", content: input.message, turn });

        const turnsRemaining = rep.turnBudget - turn;
        const reply = await generateAgentReply(agent, transcript, turnsRemaining);
        transcript.push({ role: "agent", name: agent.name, content: reply, turn });

        // Guarded write: userTurns acts as an optimistic lock against double-sends.
        const { count } = await ctx.prisma.repAttempt.updateMany({
          where: {
            id: attempt.id,
            status: "IN_PROGRESS",
            userTurns: attempt.userTurns,
          },
          data: { transcript, userTurns: turn },
        });
        if (count === 0) {
          throw new TRPCError({ code: "CONFLICT", message: "Turn already in flight" });
        }

        // Budget exhausted → auto-advance to grading.
        if (turn >= rep.turnBudget) {
          await ctx.prisma.repAttempt.update({
            where: { id: attempt.id },
            data: { status: "GRADING" },
          });
          const graded = await runGrading(ctx, attempt.id, rep, transcript);
          return attemptView(graded);
        }

        return attemptView({ ...attempt, transcript, userTurns: turn });
      }),

    /** End the rep early and get graded on what happened so far. */
    finish: sessionProcedure
      .input(z.object({ attemptId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const attempt = await ctx.prisma.repAttempt.findUnique({
          where: { id: input.attemptId },
          include: { rep: { include: { agents: true } } },
        });
        if (!attempt || attempt.userId !== ctx.userId) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        const transcript = parseTranscript(attempt.transcript);
        if (attempt.status !== "IN_PROGRESS" || attempt.userTurns === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Nothing to grade yet — send at least one message.",
          });
        }
        const { count } = await ctx.prisma.repAttempt.updateMany({
          where: { id: attempt.id, status: "IN_PROGRESS" },
          data: { status: "GRADING" },
        });
        if (count === 0) {
          throw new TRPCError({ code: "CONFLICT", message: "Already grading" });
        }
        const graded = await runGrading(ctx, attempt.id, attempt.rep, transcript);
        return attemptView(graded);
      }),

    history: sessionProcedure.query(({ ctx }) =>
      ctx.prisma.repAttempt.findMany({
        where: { userId: ctx.userId, status: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          criterionBands: true,
          createdAt: true,
          completedAt: true,
          rep: { select: { title: true, slug: true } },
        },
      }),
    ),

    /** Log a share event (build plan §4.3 telemetry). */
    logShare: sessionProcedure
      .input(z.object({ attemptId: z.string() }))
      .mutation(({ ctx, input }) => {
        logEvent("score_shared", ctx.userId, { attemptId: input.attemptId });
        return { ok: true };
      }),
  }),

  assessment: router({
    /** Start a new placement assessment, or resume an active non-expired one. */
    startOrResume: ensureUserProcedure.mutation(async ({ ctx }) => {
      // Expire any stale in-progress assessments first.
      await ctx.prisma.assessment.updateMany({
        where: {
          userId: ctx.userId,
          status: "IN_PROGRESS",
          expiresAt: { lt: new Date() },
        },
        data: { status: "EXPIRED" },
      });

      const active = await ctx.prisma.assessment.findFirst({
        where: { userId: ctx.userId, status: "IN_PROGRESS" },
        orderBy: { createdAt: "desc" },
      });
      if (active) return assessmentView(ctx, active.id);

      const expiresAt = new Date(
        Date.now() + ASSESSMENT_TTL_DAYS * 24 * 60 * 60 * 1000,
      );
      const created = await ctx.prisma.assessment.create({
        data: {
          userId: ctx.userId,
          repSlugs: [...ASSESSMENT_REP_SLUGS],
          expiresAt,
        },
      });
      logEvent("assessment_started", ctx.userId, { assessmentId: created.id });
      return assessmentView(ctx, created.id);
    }),

    /** Full assessment state: steps, current step, and profile once complete. */
    get: sessionProcedure
      .input(z.object({ assessmentId: z.string() }))
      .query(({ ctx, input }) => assessmentView(ctx, input.assessmentId)),
  }),

  outcome: router({
    /** Report a real-world outcome — seed of the score-to-offer flywheel. */
    report: ensureUserProcedure
      .input(
        z.object({
          kind: z.enum(["INTERVIEW_SCHEDULED", "OFFER", "REJECTION"]),
          companyTag: z.string().max(120).optional(),
          notes: z.string().max(2000).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const outcome = await ctx.prisma.outcome.create({
          data: {
            userId: ctx.userId,
            kind: input.kind,
            companyTag: input.companyTag,
            notes: input.notes,
          },
        });
        logEvent("outcome_reported", ctx.userId, { kind: input.kind });
        return { id: outcome.id };
      }),
  }),
});

/** Assemble the client-facing assessment state (steps + current step + profile). */
async function assessmentView(ctx: Context, assessmentId: string) {
  const assessment = await ctx.prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: {
      attempts: {
        select: { id: true, status: true, repId: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!assessment || assessment.userId !== ctx.userId) {
    throw new TRPCError({ code: "NOT_FOUND" });
  }

  const slugs = z.array(z.string()).catch([]).parse(assessment.repSlugs);
  const reps = await ctx.prisma.rep.findMany({
    where: { slug: { in: slugs } },
    select: { id: true, slug: true, title: true, agents: { select: { name: true } } },
  });
  const repBySlug = new Map(reps.map((r) => [r.slug, r]));

  const steps = slugs.map((slug) => {
    const rep = repBySlug.get(slug);
    const attempt = rep
      ? assessment.attempts.find((a) => a.repId === rep.id)
      : undefined;
    return {
      slug,
      title: rep?.title ?? slug,
      agentName: rep?.agents[0]?.name ?? "",
      repId: rep?.id ?? null,
      attemptId: attempt?.id ?? null,
      completed: attempt?.status === "COMPLETED",
      inProgress: attempt?.status === "IN_PROGRESS" || attempt?.status === "GRADING",
    };
  });

  // The current step is the first not-yet-completed rep in the fixed sequence.
  const currentStepIndex = steps.findIndex((s) => !s.completed);

  return {
    id: assessment.id,
    status: assessment.status,
    expiresAt: assessment.expiresAt,
    steps,
    currentStepIndex, // -1 when all complete
    total: steps.length,
    profile: assessment.profile,
  };
}

export type AppRouter = typeof appRouter;
