import { requireRole } from "@/lib/auth";
import PositionClient from "./PositionClient";

export default async function DirectorPositionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["director"]);
  const { id } = await params;
  return <PositionClient positionId={id} />;
}
