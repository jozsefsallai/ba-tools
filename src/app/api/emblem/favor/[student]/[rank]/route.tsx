import { FavorEmblem } from "@/app/api/emblem/_components/favor-emblem";
import {
  createEmblemResponse,
  emblemError,
} from "@/app/api/emblem/_lib/response";
import { getCachedEmblemStudent } from "@/lib/emblem-student.server";
import {
  FAVOR_EMBLEM_EXTRA_ARONA,
  FAVOR_EMBLEM_EXTRA_PLANA,
  FAVOR_EMBLEM_RANKS,
  type FavorEmblemRank,
} from "@/lib/emblems";
import { makeEmblem, processTrailingPart } from "@/lib/emblems.server";

type RouteParams = {
  student: string;
  rank: string;
};

async function findStudent(name: string) {
  if (name === "arona" || name === "Arona") {
    return FAVOR_EMBLEM_EXTRA_ARONA;
  }

  if (name === "plana" || name === "Plana") {
    return FAVOR_EMBLEM_EXTRA_PLANA;
  }

  return await getCachedEmblemStudent(name);
}

export async function GET(
  req: Request,
  {
    params,
  }: {
    params: Promise<RouteParams>;
  },
) {
  const { student: rawStudent, rank: rawRank } = await params;
  const nameOverride = new URL(req.url).searchParams.get("name") ?? undefined;

  const student = await findStudent(rawStudent);

  if (!student) {
    return emblemError("Student not found.", 404);
  }

  const {
    content: rawRankWithoutPng,
    isPng: png,
    width,
  } = processTrailingPart(rawRank);

  const rank = Number.parseInt(rawRankWithoutPng, 10) as FavorEmblemRank;

  if (!FAVOR_EMBLEM_RANKS.some(({ id }) => id === rank)) {
    return emblemError("Invalid favor emblem rank.", 400);
  }

  const output = await makeEmblem(
    <FavorEmblem rank={rank} student={student} nameOverride={nameOverride} />,
    png,
    width,
  );

  return createEmblemResponse(output, png);
}
