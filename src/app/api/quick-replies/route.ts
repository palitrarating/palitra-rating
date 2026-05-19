import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  text: z.string().trim().min(1).max(200),
  sentiment: z.enum(["any", "positive", "negative"]).optional(),
});

const QuerySchema = z.object({
  sentiment: z.enum(["any", "positive", "negative"]).optional(),
});

export async function GET(req: Request) {
  const auth = await requireApiRole(["admin", "director", "employee"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({ sentiment: url.searchParams.get("sentiment") ?? undefined });
  if (!parsed.success) return NextResponse.json({ error: "invalid_query" }, { status: 400 });

  const sentiment = parsed.data.sentiment;

  const rows = (sentiment
    ? db
        .prepare(
          `SELECT id, text, sentiment, createdAt, updatedAt
           FROM quick_replies
           WHERE sentiment = ? OR sentiment = 'any'
           ORDER BY text ASC`
        )
        .all(sentiment)
    : db.prepare(`SELECT id, text, sentiment, createdAt, updatedAt FROM quick_replies ORDER BY text ASC`).all()) as Array<{
    id: string;
    text: string;
    sentiment: "any" | "positive" | "negative";
    createdAt: number;
    updatedAt: number;
  }>;
  return NextResponse.json({ quickReplies: rows });
}

export async function POST(req: Request) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const id = crypto.randomUUID();
  const now = Date.now();
  try {
    db.prepare(
      `INSERT INTO quick_replies (id, text, sentiment, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id, parsed.data.text, parsed.data.sentiment ?? "any", now, now);
  } catch {
    return NextResponse.json({ error: "duplicate_text" }, { status: 409 });
  }

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "quick_reply_create",
    entityType: "quick_reply",
    entityId: id,
    details: { text: parsed.data.text, sentiment: parsed.data.sentiment ?? "any" },
  });

  return NextResponse.json({ ok: true, id });
}
