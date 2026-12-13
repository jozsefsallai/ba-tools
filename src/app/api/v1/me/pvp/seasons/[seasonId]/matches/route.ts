import {
  createPvpMatch,
  listPvpMatches,
  pvpMatchRangeSchema,
} from "@/lib/public-api/resources/pvp.server";
import { created, ok } from "@/lib/public-api/response";
import { parseQuery, readJsonObject, userRoute } from "@/lib/public-api/route";

export const POST = userRoute<Params>(async (req, { seasonId }, userId) => {
  return created(
    await createPvpMatch(userId, seasonId, await readJsonObject(req)),
  );
});

export const GET = userRoute<Params>(async (req, { seasonId }, userId) => {
  return ok(
    await listPvpMatches(
      userId,
      seasonId,
      parseQuery(req, pvpMatchRangeSchema),
    ),
    {
      cache: "private",
    },
  );
});

type Params = {
  seasonId: string;
};
