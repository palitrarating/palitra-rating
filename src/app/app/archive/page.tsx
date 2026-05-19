import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export default async function ArchivePage() {
  await requireUser();
  redirect("/app");
}
