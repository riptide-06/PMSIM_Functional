import { NextResponse } from "next/server";
import { verifyMagicLink } from "@/server/auth";
import { getSessionUserId, setSessionCookie } from "@/server/session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(new URL("/history?auth=invalid", url.origin));
  }

  const currentUserId = await getSessionUserId();
  const user = await verifyMagicLink(token, currentUserId);
  if (!user) {
    return NextResponse.redirect(new URL("/history?auth=invalid", url.origin));
  }

  await setSessionCookie(user.id);
  return NextResponse.redirect(new URL("/history?auth=ok", url.origin));
}
