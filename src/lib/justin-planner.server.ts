import "server-only";

import { unstable_cache } from "next/cache";

const STUDENTS_URL = "https://justin163.com/planner/json/skillinfo/en.json";
const FETCH_TIMEOUT_MS = 10_000;

const getCachedStudentIds = unstable_cache(
  async () => {
    const response = await fetch(STUDENTS_URL, {
      // Over the 2 MB the data cache takes, so only the ids are cached
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Justin's Planner answered with ${response.status}`);
    }

    const students: Record<string, unknown> = await response.json();
    const ids = Object.keys(students).map(Number).filter(Number.isInteger);

    if (ids.length === 0) {
      throw new Error("Justin's Planner has no students");
    }

    return ids;
  },
  [
    "justin-planner-student-ids",
  ],
  {
    revalidate: 86_400,
  },
);

export async function getJustinPlannerStudentIds() {
  try {
    return await getCachedStudentIds();
  } catch (error) {
    console.error("Failed to load the students of Justin's Planner", error);

    return null;
  }
}
