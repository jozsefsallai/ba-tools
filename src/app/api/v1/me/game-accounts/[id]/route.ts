import {
  deleteGameAccount,
  getGameAccount,
  updateGameAccount,
} from "@/lib/public-api/resources/game-accounts.server";
import { noContent, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

type Params = {
  id: string;
};

export const GET = userRoute<Params>(async (_req, { id }, userId) => {
  return ok(await getGameAccount(userId, id), {
    cache: "private",
  });
});

export const PATCH = userRoute<Params>(async (req, { id }, userId) => {
  return ok(await updateGameAccount(userId, id, await readJsonObject(req)), {
    cache: "private",
  });
});

export const DELETE = userRoute<Params>(async (_req, { id }, userId) => {
  await deleteGameAccount(userId, id);

  return noContent();
});
