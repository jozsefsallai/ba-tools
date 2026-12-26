import {
  createGameAccount,
  listGameAccounts,
} from "@/lib/public-api/resources/game-accounts.server";
import { created, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const GET = userRoute(async (_req, _params, userId) => {
  return ok(await listGameAccounts(userId), {
    cache: "private",
  });
});

export const POST = userRoute(async (req, _params, userId) => {
  return created(await createGameAccount(userId, await readJsonObject(req)));
});
