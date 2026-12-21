import {
  cafeStatisticsQuerySchema,
  getCafeStatistics,
} from "@/lib/public-api/resources/cafe-visits.server";
import { ok } from "@/lib/public-api/response";
import { parseQuery, userRoute } from "@/lib/public-api/route";

export const GET = userRoute<Params>(async (req, { accountId }, userId) => {
  return ok(
    await getCafeStatistics(
      userId,
      accountId,
      parseQuery(req, cafeStatisticsQuerySchema),
    ),
    {
      cache: "private",
    },
  );
});

type Params = {
  accountId: string;
};
