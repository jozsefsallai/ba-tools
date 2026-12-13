import {
  createTimelineGroup,
  listTimelineGroups,
} from "@/lib/public-api/resources/timeline-groups.server";
import { created, okPage } from "@/lib/public-api/response";
import {
  parsePagination,
  readJsonObject,
  userRoute,
} from "@/lib/public-api/route";

export const GET = userRoute(async (req, _params, userId) => {
  return okPage(await listTimelineGroups(userId, parsePagination(req)), {
    cache: "private",
  });
});

export const POST = userRoute(async (req, _params, userId) => {
  return created(await createTimelineGroup(userId, await readJsonObject(req)));
});
