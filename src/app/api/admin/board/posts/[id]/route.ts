import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id } = await params;

  const exists = db.prepare(`SELECT id FROM board_posts WHERE id = ? LIMIT 1`).get(id) as { id: string } | undefined;
  if (!exists) return NextResponse.json({ error: "not_found" }, { status: 404 });

  db.prepare(`DELETE FROM board_posts WHERE id = ?`).run(id);

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "board_post_delete",
    entityType: "board_post",
    entityId: id,
    details: { method: req.method },
  });

  return NextResponse.json({ ok: true });
}
