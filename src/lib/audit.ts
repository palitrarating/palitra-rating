import crypto from "crypto";

import { db } from "@/lib/db";

export type AuditActionType =
  | "user_create"
  | "user_update"
  | "user_delete"
  | "position_create"
  | "position_update"
  | "position_delete"
  | "quick_reply_create"
  | "quick_reply_update"
  | "quick_reply_delete"
  | "feedback_delete"
  | "feedback_update";

export type AuditEntityType = "user" | "position" | "quick_reply" | "feedback";

export function writeAuditLog(input: {
  actorUserId: string;
  actionType: AuditActionType;
  entityType: AuditEntityType;
  entityId: string;
  details: unknown;
}) {
  db.prepare(
    `INSERT INTO audit_logs (id, actorUserId, actionType, entityType, entityId, detailsJson, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    input.actorUserId,
    input.actionType,
    input.entityType,
    input.entityId,
    JSON.stringify(input.details ?? null),
    Date.now()
  );
}
