import {
  createRecruitmentSession,
  listRecruitmentSessions,
} from "@/lib/public-api/resources/recruitment.server";
import { created, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const GET = userRoute<Params>(async (_req, { accountId }, userId) => {
  return ok(await listRecruitmentSessions(userId, accountId), {
    cache: "private",
  });
});

export const POST = userRoute<Params>(async (req, { accountId }, userId) => {
  return created(
    await createRecruitmentSession(
      userId,
      accountId,
      await readJsonObject(req),
    ),
  );
});

type Params = {
  accountId: string;
};
