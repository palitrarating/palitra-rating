import { requireRole } from "@/lib/auth";
import FeedbackClient from "./FeedbackClient";

export default async function AdminFeedbackPage() {
  await requireRole(["admin"]);
  return <FeedbackClient />;
}
