import { NextResponse } from "next/server";

import { requireApiUser } from "@/lib/api-auth";
import { fullName } from "@/lib/auth";
import { db } from "@/lib/db";
import { unauthorizedJson } from "@/lib/permissions";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const currentUser = await requireApiUser();
  if (!currentUser) return unauthorizedJson();

  const { id } = await params;
  const user = db
    .prepare(
      `SELECT u.id, u.login, u.lastName, u.firstName, u.middleName, u.role, u.positionId,
              p.name as positionName, u.createdAt, u.updatedAt
       FROM users u
       LEFT JOIN positions p ON p.id = u.positionId
       WHERE u.id = ?
       LIMIT 1`
    )
    .get(id) as
    | {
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
      }
    | undefined;

  if (!user) return NextResponse.json({ error: "not_found" }, { status: 404 });

  return NextResponse.json({
    user: {
      ...user,
      fullName: fullName(user),
    },
  });
}
