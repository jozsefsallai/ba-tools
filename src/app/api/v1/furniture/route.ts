import { listInteractiveFurniture } from "@/lib/public-api/resources/cafe-visits.server";
import { ok } from "@/lib/public-api/response";
import { publicRoute } from "@/lib/public-api/route";

export const GET = publicRoute(async () => {
  return ok(await listInteractiveFurniture(), {
    cache: "public",
  });
});
