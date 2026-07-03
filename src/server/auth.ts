import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";

const TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Create a magic-link token and "send" it.
 * v1 has no SMTP: in development the link is logged to the server console
 * and returned so the UI can surface it. TODO(prod): wire an email provider.
 */
export async function createMagicLink(email: string, userId: string | null) {
  const token = randomBytes(32).toString("hex");
  await prisma.magicLinkToken.create({
    data: {
      tokenHash: hashToken(token),
      email,
      userId,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    },
  });
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const link = `${base}/api/auth/verify?token=${token}`;
  console.log(`\n[auth] Magic link for ${email}:\n${link}\n`);
  return { link, isDev: process.env.NODE_ENV !== "production" };
}

/**
 * Verify a magic-link token and resolve which user the session should become.
 * If the current session is a guest, their attempt history migrates with them.
 */
export async function verifyMagicLink(token: string, currentUserId: string | null) {
  const record = await prisma.magicLinkToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return null;
  }
  await prisma.magicLinkToken.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });

  const email = record.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  const current = currentUserId
    ? await prisma.user.findUnique({ where: { id: currentUserId } })
    : null;

  if (existing) {
    // Log into the registered account; carry over any guest attempts.
    if (current?.isGuest && current.id !== existing.id) {
      await prisma.repAttempt.updateMany({
        where: { userId: current.id },
        data: { userId: existing.id },
      });
    }
    return existing;
  }

  if (current?.isGuest) {
    // Upgrade the guest in place — history is already theirs.
    return prisma.user.update({
      where: { id: current.id },
      data: { email, isGuest: false },
    });
  }

  return prisma.user.create({ data: { email, isGuest: false } });
}
