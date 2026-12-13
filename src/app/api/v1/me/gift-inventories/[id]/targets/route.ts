import { createGiftTarget } from "@/lib/public-api/resources/gift-inventories.server";
import { created } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const POST = userRoute<Params>(async (req, { id }, userId) => {
  return created(await createGiftTarget(userId, id, await readJsonObject(req)));
});

type Params = {
  id: string;
};
