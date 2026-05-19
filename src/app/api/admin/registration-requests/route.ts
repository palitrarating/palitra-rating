import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

export async function GET() {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const rows = db.prepare(`
    SELECT r.id, r.login, r.lastName, r.firstName, r.middleName, r.role, r.positionId, r.status, r.createdAt,
           p.name as positionName
    FROM registration_requests r
    LEFT JOIN positions p ON p.id = r.positionId
    ORDER BY r.createdAt DESC
  `).all() as Array<{
    id: string;
    login: string;
    lastName: string;
    firstName: string;
    middleName: string | null;
    role: "employee" | "director";
    positionId: string | null;
    status: "pending" | "approved" | "rejected";
    createdAt: number;
    positionName: string | null;
  }>;

  return NextResponse.json({
    requests: rows.map((r) => ({
      ...r,
      fullName: [r.lastName, r.firstName, r.middleName].filter(Boolean).join(" "),
    })),
  });
}
