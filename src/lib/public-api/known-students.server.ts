import "server-only";

import { db } from "@/lib/db";
import { ApiError } from "@/lib/public-api/response";

const TEAM_SIZE = 6;

export function teamStudentIds(team: unknown): unknown[] {
  return Array.isArray(team)
    ? team.slice(0, TEAM_SIZE).map((item) => item?.studentId)
    : [];
}

// Anything that isn't a student id is left for Convex to reject.
export async function requireKnownStudents(values: unknown[]) {
  const ids = [
    ...new Set(
      values.filter(
        (value): value is string => typeof value === "string" && value !== "",
      ),
    ),
  ];

  if (ids.length === 0) {
    return;
  }

  const students = await db.student.findMany({
    where: {
      id: {
        in: ids,
      },
    },
    select: {
      id: true,
    },
  });

  const known = new Set(students.map(({ id }) => id));
  const unknown = ids.filter((id) => !known.has(id));

  if (unknown.length > 0) {
    throw new ApiError(
      "INVALID_REQUEST",
      `There are no students with these ids: ${unknown.join(", ")}.`,
    );
  }
}
