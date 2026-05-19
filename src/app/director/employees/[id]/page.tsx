import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";

export default async function DirectorEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["director"]);
  const { id } = await params;
  redirect(`/director/users/${encodeURIComponent(id)}`);
}
