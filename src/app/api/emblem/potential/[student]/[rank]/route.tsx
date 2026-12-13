import { PotentialEmblem } from "@/app/api/emblem/_components/potential-emblem";
import {
  createEmblemResponse,
  emblemError,
} from "@/app/api/emblem/_lib/response";
import { getCachedEmblemStudent } from "@/lib/emblem-student.server";
import type { PotentialEmblemRank } from "@/lib/emblems";
import { makeEmblem, processTrailingPart } from "@/lib/emblems.server";

const POTENTIAL_RANKS: number[] = [
  25,
  50,
];

type RouteParams = {
  student: string;
  rank: string;
};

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

  const student = await getCachedEmblemStudent(rawStudent);

  if (!student) {
    return emblemError("Student not found.", 404);
  }

  const {
    content: rawRankWithoutPng,
    isPng: png,
    width,
  } = processTrailingPart(rawRank);

  const rank = Number.parseInt(rawRankWithoutPng, 10) as PotentialEmblemRank;

  if (!POTENTIAL_RANKS.includes(rank)) {
    return emblemError("Invalid potential emblem rank.", 400);
  }

  const output = await makeEmblem(
    <PotentialEmblem
      rank={rank}
      student={student}
      nameOverride={nameOverride}
    />,
    png,
    width,
  );

  return createEmblemResponse(output, png);
}
