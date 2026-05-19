import { requireRole } from "@/lib/auth";
import StatisticsClient from "./StatisticsClient";

export default async function DirectorStatisticsPage() {
  await requireRole(["director"]);
  return <StatisticsClient />;
}
