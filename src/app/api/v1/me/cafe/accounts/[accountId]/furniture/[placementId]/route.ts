import {
  deleteCafeFurniture,
  updateCafeFurniture,
} from "@/lib/public-api/resources/cafe-visits.server";
import { noContent, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const PATCH = userRoute<Params>(
  async (req, { accountId, placementId }, userId) => {
    return ok(
      await updateCafeFurniture(
        userId,
        accountId,
        placementId,
        await readJsonObject(req),
      ),
      {
        cache: "private",
      },
    );
  },
);

export const DELETE = userRoute<Params>(
  async (_req, { accountId, placementId }, userId) => {
    await deleteCafeFurniture(userId, accountId, placementId);

    return noContent();
  },
);

type Params = {
  accountId: string;
  placementId: string;
};
