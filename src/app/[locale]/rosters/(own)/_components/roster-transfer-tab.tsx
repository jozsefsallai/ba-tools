"use client";

import { UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense, use, useState } from "react";
import {
  type RosterItem,
  studentShortName,
} from "@/app/[locale]/rosters/_lib/roster-items";
import { PlannerExport } from "@/components/common/planner-export";
import { ImportJustinRosterDialog } from "@/components/dialogs/import-justin-roster-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useStudents } from "@/hooks/use-students";
import { track } from "@/lib/analytics/posthog.client";
import {
  rosterItemsToJustinPlanner,
  toJustinPlannerForms,
  updateJustinPlannerFile,
} from "@/lib/justin";
import { JUSTIN_PLANNER } from "@/lib/justin-planner";
import { buildStudentIconUrl } from "@/lib/url";

type JustinRosterExportProps = {
  items: RosterItem[];
  plannerStudentIds: Promise<number[] | null>;
};

type RosterTransferTabProps = JustinRosterExportProps & {
  onImport: (items: RosterItem[]) => void;
};

type UnavailableStudentsProps = {
  items: RosterItem[];
  includedIds: string[];
  onChange: (includedIds: string[]) => void;
};

function UnavailableStudents({
  items,
  includedIds,
  onChange,
}: UnavailableStudentsProps) {
  const t = useTranslations();

  function toggle(studentId: string, included: boolean) {
    const others = includedIds.filter((id) => id !== studentId);

    onChange(
      included
        ? [
            ...others,
            studentId,
          ]
        : others,
    );
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 font-medium">
        {t("tools.roster.editor.transfer.unavailable")}
      </legend>

      <p className="text-muted-foreground">
        {t("tools.roster.editor.transfer.unavailableHint")}
      </p>

      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {items.map(({ student }) => (
          <Label key={student.id} className="py-1 font-normal">
            <Checkbox
              checked={includedIds.includes(student.id)}
              onCheckedChange={(checked) =>
                toggle(student.id, checked === true)
              }
            />

            <img
              src={buildStudentIconUrl(student)}
              alt=""
              className="size-6 rounded-sm object-cover"
            />

            {studentShortName(student)}
          </Label>
        ))}
      </div>
    </fieldset>
  );
}

function JustinRosterExport({
  items: rosterItems,
  plannerStudentIds,
}: JustinRosterExportProps) {
  const t = useTranslations();

  const { students } = useStudents();

  const knownIds = use(plannerStudentIds);

  const [includedIds, setIncludedIds] = useState<string[]>([]);

  const items = toJustinPlannerForms(rosterItems, students);

  // The planner refuses the whole file over a student it doesn't have
  const unavailable = knownIds
    ? items.filter(({ student }) => !knownIds.includes(student.schaleDbId))
    : [];

  const exported = items.filter(
    (item) =>
      !unavailable.includes(item) || includedIds.includes(item.student.id),
  );

  return (
    <PlannerExport
      name={JUSTIN_PLANNER.name}
      url={JUSTIN_PLANNER.url}
      filename="justin-planner-students.json"
      description={t("tools.roster.editor.transfer.exportDescription")}
      baseFileHint={t("tools.roster.editor.transfer.baseFileHint")}
      disabled={exported.length === 0}
      createFile={() => rosterItemsToJustinPlanner(exported)}
      updateFile={(base) => updateJustinPlannerFile(base, exported)}
      onExport={(method, updatedFile) =>
        track("roster_exported", {
          format: "justin",
          method,
          student_count: exported.length,
          updated_file: updatedFile,
        })
      }
    >
      <div className="flex flex-col gap-3">
        {unavailable.length > 0 && (
          <UnavailableStudents
            items={unavailable}
            includedIds={includedIds}
            onChange={setIncludedIds}
          />
        )}

        <p>
          {t("tools.roster.editor.transfer.included", {
            count: exported.length,
            total: items.length,
          })}
        </p>
      </div>
    </PlannerExport>
  );
}

export function RosterTransferTab({
  items,
  plannerStudentIds,
  onImport,
}: RosterTransferTabProps) {
  const t = useTranslations();

  const { students } = useStudents();

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">
          {t("tools.roster.editor.transfer.import")}
        </h2>

        <p className="text-muted-foreground text-sm">
          {t("tools.roster.editor.transfer.importDescription")}
        </p>

        <ImportJustinRosterDialog students={students} onImport={onImport}>
          <Button variant="outline" className="self-start">
            <UploadIcon />
            {t("tools.roster.editor.importJustinPlanner.trigger")}
          </Button>
        </ImportJustinRosterDialog>
      </section>

      <section className="flex flex-col gap-3 border-t pt-6">
        <h2 className="font-semibold">
          {t("tools.roster.editor.transfer.export")}
        </h2>

        <Suspense
          fallback={
            <p className="text-muted-foreground text-sm">
              {t("common.loading")}
            </p>
          }
        >
          <JustinRosterExport
            items={items}
            plannerStudentIds={plannerStudentIds}
          />
        </Suspense>
      </section>
    </div>
  );
}
