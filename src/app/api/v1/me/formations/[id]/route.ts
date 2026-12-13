import {
  deleteFormation,
  getFormation,
  updateFormation,
} from "@/lib/public-api/resources/formations.server";
import { noContent, ok } from "@/lib/public-api/response";
import { readJsonObject, userRoute } from "@/lib/public-api/route";

export const GET = userRoute<Params>(async (_req, { id }, userId) => {
  return ok(await getFormation(userId, id), {
    cache: "private",
  });
});

export const PATCH = userRoute<Params>(async (req, { id }, userId) => {
  return ok(await updateFormation(userId, id, await readJsonObject(req)), {
    cache: "private",
  });
});

export const DELETE = userRoute<Params>(async (_req, { id }, userId) => {
  await deleteFormation(userId, id);

  return noContent();
});

type Params = {
  id: string;
};
