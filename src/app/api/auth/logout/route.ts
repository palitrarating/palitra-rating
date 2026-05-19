import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearSessionCookie, deleteSession } from "@/lib/auth";

const SESSION_COOKIE = "sessionId";

export async function POST(req: Request) {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (sessionId) {
    await deleteSession(sessionId);
  }

  await clearSessionCookie();
  const url = new URL("/login", req.url);
  return NextResponse.redirect(url, { status: 303 });
}
