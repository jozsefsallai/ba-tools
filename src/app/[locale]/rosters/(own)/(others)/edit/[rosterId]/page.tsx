import { RosterEditor } from "@/app/[locale]/rosters/(own)/_components/roster-editor";
import { getJustinPlannerStudentIds } from "@/lib/justin-planner.server";
import type { Id } from "~convex/dataModel";

export default async function ManageRosterPage({
  params,
}: {
  params: Promise<{
    rosterId: Id<"roster">;
  }>;
}) {
  const { rosterId } = await params;

  return (
    <RosterEditor
      rosterId={rosterId}
      plannerStudentIds={getJustinPlannerStudentIds()}
    />
  );
}
