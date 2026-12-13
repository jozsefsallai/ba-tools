import { createPvpEnemyTeam } from "@/lib/public-api/resources/pvp.server";
import { created } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const POST = userRoute<Params>(async (req, { seasonId }, userId) => {
  return created(
    await createPvpEnemyTeam(userId, seasonId, await readJsonObject(req)),
  );
});

type Params = {
  seasonId: string;
};
