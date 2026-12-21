import {
  cafeVisitQuerySchema,
  listCafeInvites,
  saveCafeInvite,
} from "@/lib/public-api/resources/cafe-visits.server";
import { ok, okPage } from "@/lib/public-api/response";
import {
  parsePagination,
  parseQuery,
  readJsonObject,
  userRoute,
} from "@/lib/public-api/route";

export const GET = userRoute<Params>(async (req, { accountId }, userId) => {
  return okPage(
    await listCafeInvites(
      userId,
      accountId,
      parseQuery(req, cafeVisitQuerySchema),
      parsePagination(req),
    ),
    {
      cache: "private",
    },
  );
});

export const PUT = userRoute<Params>(async (req, { accountId }, userId) => {
  return ok(
    await saveCafeInvite(userId, accountId, await readJsonObject(req)),
    {
      cache: "private",
    },
  );
});

type Params = {
  accountId: string;
};
