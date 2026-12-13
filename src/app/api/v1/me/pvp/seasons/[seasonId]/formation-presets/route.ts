import {
  createPvpFormationPreset,
  listPvpFormationPresets,
  pvpPresetSearchSchema,
} from "@/lib/public-api/resources/pvp.server";
import { created, ok } from "@/lib/public-api/response";
import { parseQuery, readJsonObject, userRoute } from "@/lib/public-api/route";

export const POST = userRoute<Params>(async (req, { seasonId }, userId) => {
  return created(
    await createPvpFormationPreset(userId, seasonId, await readJsonObject(req)),
  );
});

export const GET = userRoute<Params>(async (req, { seasonId }, userId) => {
  return ok(
    await listPvpFormationPresets(
      userId,
      seasonId,
      parseQuery(req, pvpPresetSearchSchema),
    ),
    {
      cache: "private",
    },
  );
});

type Params = {
  seasonId: string;
};
