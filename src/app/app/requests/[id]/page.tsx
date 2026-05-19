import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export default async function RequestDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  await params;
  redirect("/app");
}
