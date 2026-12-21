import {
  createCafeAccount,
  listCafeAccounts,
} from "@/lib/public-api/resources/cafe-visits.server";
import { created, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const GET = userRoute(async (_req, _params, userId) => {
  return ok(await listCafeAccounts(userId), {
    cache: "private",
  });
});

export const POST = userRoute(async (req, _params, userId) => {
  return created(await createCafeAccount(userId, await readJsonObject(req)));
});
