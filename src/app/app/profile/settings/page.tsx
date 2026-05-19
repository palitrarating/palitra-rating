import { requireUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import SettingsClient from "./SettingsClient";

export default async function ProfileSettingsPage() {
  notFound();
  await requireUser();
  return <SettingsClient />;
}
