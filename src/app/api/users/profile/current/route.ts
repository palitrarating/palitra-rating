import { NextResponse } from "next/server";

import { publicUser } from "@/lib/auth";
import { requireApiUser } from "@/lib/api-auth";
import { unauthorizedJson } from "@/lib/permissions";

export async function GET() {
  const user = await requireApiUser();
  if (!user) return unauthorizedJson();
  return NextResponse.json({ user: publicUser(user) });
}
