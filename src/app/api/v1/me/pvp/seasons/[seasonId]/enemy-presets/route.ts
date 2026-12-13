import {
  createPvpEnemyPreset,
  listPvpEnemyPresets,
  pvpPresetSearchSchema,
} from "@/lib/public-api/resources/pvp.server";
import { created, okPage } from "@/lib/public-api/response";
import {
  parsePagination,
  parseQuery,
  readJsonObject,
  userRoute,
} from "@/lib/public-api/route";

export const POST = userRoute<Params>(async (req, { seasonId }, userId) => {
  return created(
    await createPvpEnemyPreset(userId, seasonId, await readJsonObject(req)),
  );
});

export const GET = userRoute<Params>(async (req, { seasonId }, userId) => {
  return okPage(
    await listPvpEnemyPresets(
      userId,
      seasonId,
      parseQuery(req, pvpPresetSearchSchema),
      parsePagination(req),
    ),
    {
      cache: "private",
    },
  );
});

type Params = {
  seasonId: string;
};
