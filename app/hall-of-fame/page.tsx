import { getGames, getTopScores } from "@/lib/data";
import HallOfFameClient from "./HallOfFameClient";

export default async function HallOfFame() {
  const games = await getGames();
  const firstGameId = games[0]?.id ?? "";
  const initialScores = firstGameId ? await getTopScores(firstGameId, 12) : [];

  return (
    <HallOfFameClient
      games={games}
      initialScores={initialScores}
      initialTab={firstGameId}
    />
  );
}
