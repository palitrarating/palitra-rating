import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiUser } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { fullName } from "@/lib/auth";
import { canReceiveFeedback, unauthorizedJson } from "@/lib/permissions";

const QuerySchema = z.object({
  q: z.string().optional(),
});

export async function GET(req: Request) {
  const currentUser = await requireApiUser();
  if (!currentUser) return unauthorizedJson();

  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({ q: url.searchParams.get("q") ?? undefined });
  if (!parsed.success) return NextResponse.json({ error: "invalid_query" }, { status: 400 });

  const q = parsed.data.q?.trim() ?? "";
  const like = `%${q}%`;

  const rows = db
    .prepare(
      `SELECT u.id, u.login, u.lastName, u.firstName, u.middleName, u.role, u.positionId,
              p.name as positionName, u.createdAt, u.updatedAt
       FROM users u
       LEFT JOIN positions p ON p.id = u.positionId
       WHERE u.id <> ?
         AND u.role IN ('employee', 'director')
         AND (
           ? = ''
           OR u.lastName LIKE ?
           OR u.firstName LIKE ?
           OR COALESCE(u.middleName, '') LIKE ?
           OR u.login LIKE ?
           OR COALESCE(p.name, '') LIKE ?
           OR u.role LIKE ?
         )
       ORDER BY u.role ASC, u.lastName ASC, u.firstName ASC`
    )
    .all(currentUser.id, q, like, like, like, like, like, like) as Array<{
      id: string;
      login: string;
      lastName: string;
      firstName: string;
      middleName: string | null;
      role: "employee" | "director" | "admin";
      positionId: string | null;
      positionName: string | null;
      createdAt: number;
      updatedAt: number;
    }>;

  return NextResponse.json({
    users: rows
      .filter((row) => canReceiveFeedback(row.role))
      .map((row) => ({
        ...row,
        fullName: fullName(row),
      })),
  });
}
