import { deleteCafeVisit } from "@/lib/public-api/resources/cafe-visits.server";
import { noContent } from "@/lib/public-api/response";
import { userRoute } from "@/lib/public-api/route";

export const DELETE = userRoute<Params>(
  async (_req, { accountId, visitId }, userId) => {
    await deleteCafeVisit(userId, accountId, visitId);

    return noContent();
  },
);

type Params = {
  accountId: string;
  visitId: string;
};
