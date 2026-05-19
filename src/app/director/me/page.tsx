import { requireRole } from "@/lib/auth";
import MeClient from "./MeClient";

export default async function DirectorMePage() {
  await requireRole(["director"]);
  return <MeClient />;
}
