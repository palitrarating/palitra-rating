import { requireRole } from "@/lib/auth";

export default async function DirectorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole(["director"]);
  return <>{children}</>;
}
