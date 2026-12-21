import { deleteCafeInvite } from "@/lib/public-api/resources/cafe-visits.server";
import { noContent } from "@/lib/public-api/response";
import { userRoute } from "@/lib/public-api/route";

export const DELETE = userRoute<Params>(
  async (_req, { accountId, inviteId }, userId) => {
    await deleteCafeInvite(userId, accountId, inviteId);

    return noContent();
  },
);

type Params = {
  accountId: string;
  inviteId: string;
};
