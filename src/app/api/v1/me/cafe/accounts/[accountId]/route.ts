import {
  deleteCafeAccount,
  getCafeAccount,
  updateCafeAccount,
} from "@/lib/public-api/resources/cafe-visits.server";
import { noContent, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const GET = userRoute<Params>(async (_req, { accountId }, userId) => {
  return ok(await getCafeAccount(userId, accountId), {
    cache: "private",
  });
});

export const PATCH = userRoute<Params>(async (req, { accountId }, userId) => {
  return ok(
    await updateCafeAccount(userId, accountId, await readJsonObject(req)),
    {
      cache: "private",
    },
  );
});

export const DELETE = userRoute<Params>(async (_req, { accountId }, userId) => {
  await deleteCafeAccount(userId, accountId);

  return noContent();
});

type Params = {
  accountId: string;
};
