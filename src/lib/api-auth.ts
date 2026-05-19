import { cookies } from "next/headers";

import { getSessionUser, type AppRole, type User } from "@/lib/auth";

const SESSION_COOKIE = "sessionId";

export async function getCurrentApiUser() {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (!sessionId) return null;
  const sessionUser = await getSessionUser(sessionId);
  return sessionUser?.user ?? null;
}

export async function requireApiUser() {
  return getCurrentApiUser();
}

export async function requireApiRole(roles: AppRole[]) {
  const user = await getCurrentApiUser();
  if (!user) return null;
  if (!roles.includes(user.role)) return "forbidden" as const;
  return user;
}

export function isSameUser(a: Pick<User, "id"> | null | undefined, b: Pick<User, "id"> | null | undefined) {
  return !!a && !!b && a.id === b.id;
}
