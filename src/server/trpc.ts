import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { prisma } from "./db";
import { getSessionUserId, setSessionCookie } from "./session";

export async function createContext() {
  const userId = await getSessionUserId();
  return { prisma, userId };
}

export type Context = Awaited<ReturnType<typeof createContext>>;

const t = initTRPC.context<Context>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

/** Requires an existing session (guest or registered). */
export const sessionProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.userId) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "No session" });
  }
  return next({ ctx: { ...ctx, userId: ctx.userId } });
});

/**
 * Like sessionProcedure, but transparently creates a guest user + session
 * cookie when none exists — a nervous first-timer must never see a login wall.
 */
export const ensureUserProcedure = t.procedure.use(async ({ ctx, next }) => {
  let userId = ctx.userId;
  if (!userId) {
    const user = await ctx.prisma.user.create({ data: { isGuest: true } });
    await setSessionCookie(user.id);
    userId = user.id;
  }
  return next({ ctx: { ...ctx, userId } });
});
