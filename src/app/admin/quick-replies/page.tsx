import { requireRole } from "@/lib/auth";
import QuickRepliesClient from "./QuickRepliesClient";

export default async function AdminQuickRepliesPage() {
  await requireRole(["admin"]);
  return <QuickRepliesClient />;
}
