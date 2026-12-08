import { Suspense } from "react";
import GamePlayer from "./GamePlayer";

// Los params se resuelven en el cliente; Suspense permite prerenderizar el resto.
export default function GamePlayerPage({
  params,
}: PageProps<"/games/[id]/play">) {
  return (
    <Suspense fallback={null}>
      <GamePlayer params={params} />
    </Suspense>
  );
}
