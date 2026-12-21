import {
  createCafeFurniture,
  listCafeFurniture,
} from "@/lib/public-api/resources/cafe-visits.server";
import { created, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const GET = userRoute<Params>(async (_req, { accountId }, userId) => {
  return ok(await listCafeFurniture(userId, accountId), {
    cache: "private",
  });
});

export const POST = userRoute<Params>(async (req, { accountId }, userId) => {
  return created(
    await createCafeFurniture(userId, accountId, await readJsonObject(req)),
  );
});

type Params = {
  accountId: string;
};
