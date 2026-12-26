import { NextResponse } from "next/server";
import { getCachedWornEquipment } from "@/lib/data/game-items.server";
import { getCachedScannableStudents } from "@/lib/data/students.server";

export type RosterScanCatalog = {
  students: Awaited<ReturnType<typeof getCachedScannableStudents>>;
  equipment: Awaited<ReturnType<typeof getCachedWornEquipment>>;
};

export async function GET() {
  const [students, equipment] = await Promise.all([
    getCachedScannableStudents(),
    getCachedWornEquipment(),
  ]);

  return NextResponse.json({
    students,
    equipment,
  } satisfies RosterScanCatalog);
}
