import {
  deleteTimeline,
  getTimeline,
  updateTimeline,
} from "@/lib/public-api/resources/timelines.server";
import { noContent, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const GET = userRoute<Params>(async (_req, { id }, userId) => {
  return ok(await getTimeline(userId, id), {
    cache: "private",
  });
});

export const PATCH = userRoute<Params>(async (req, { id }, userId) => {
  return ok(await updateTimeline(userId, id, await readJsonObject(req)), {
    cache: "private",
  });
});

export const DELETE = userRoute<Params>(async (_req, { id }, userId) => {
  await deleteTimeline(userId, id);

  return noContent();
});

type Params = {
  id: string;
};
