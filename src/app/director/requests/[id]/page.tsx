import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";

export default async function DirectorRequestDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["director"]);
  await params;
  redirect("/director");
}
