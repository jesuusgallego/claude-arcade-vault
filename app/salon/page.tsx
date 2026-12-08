import { HallOfFame } from "@/components/hall-of-fame";
import { getAllLeaderboards } from "@/lib/leaderboard";

export default async function SalonPage() {
  // Los 8 rankings en una consulta; las pestañas filtran en el cliente.
  const boards = await getAllLeaderboards();
  return <HallOfFame boards={boards} />;
}
