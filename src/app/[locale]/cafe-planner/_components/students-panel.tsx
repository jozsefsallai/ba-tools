"use client";

import { UserPlusIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { StudentIcon } from "@/app/[locale]/cafe-planner/_components/student-icon";
import {
  useCafeData,
  useCafeName,
  useCafeStudents,
  usePlaceableStudents,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { IconAction } from "@/components/common/icon-action";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import type { AnalyticsEvents } from "@/lib/analytics/events";
import type {
  StudentActivity,
  VisitActivity,
} from "@/lib/cafe-planner/cafe-visit";
import { usablePieces } from "@/lib/cafe-planner/interactions";
import {
  type CafeLayout,
  MAX_LAYOUT_STUDENTS,
} from "@/lib/cafe-planner/layout";
import type { LayoutStudent } from "@/lib/data/layout-students";

type AddSource = AnalyticsEvents["cafe_student_added"]["source"];

type StudentsPanelProps = {
  characterIds: number[];
  layout: CafeLayout;
  activity: VisitActivity;
  areGuests: boolean;
  onAdd: (characterId: number, source: AddSource) => void;
  onRemove: (characterId: number) => void;
  onDismissGuests: () => void;
};

type StudentRowProps = {
  student: LayoutStudent;
  activity: StudentActivity | undefined;
  onRemove: () => void;
};

type SuggestionsProps = {
  students: LayoutStudent[];
  onAdd: (student: LayoutStudent) => void;
};

function StudentRow({ student, activity, onRemove }: StudentRowProps) {
  const t = useTranslations();

  const { index } = useCafeData();

  const cafeName = useCafeName();

  const piece = index.get(activity?.pieceId ?? 0);
  const status = activity?.status ?? "loading";

  return (
    <li className="flex items-center gap-2 rounded-md p-1">
      <StudentIcon student={student} className="size-10 shrink-0" />

      <span className="flex min-w-0 flex-1 flex-col text-sm">
        <span className="truncate">{student.name}</span>

        <span className="truncate text-xs text-muted-foreground">
          {piece
            ? t("tools.cafePlanner.students.using", {
                piece: cafeName(piece),
              })
            : t(`tools.cafePlanner.students.status.${status}`)}
        </span>
      </span>

      <IconAction
        icon={XIcon}
        label={t("tools.cafePlanner.students.remove", {
          name: student.name,
        })}
        onClick={onRemove}
      />
    </li>
  );
}

function Suggestions({ students, onAdd }: SuggestionsProps) {
  const t = useTranslations();

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">
        {t("tools.cafePlanner.students.suggested")}
      </h2>

      <ul className="flex flex-wrap gap-1.5">
        {students.map((student) => (
          <li key={student.id}>
            <button
              type="button"
              aria-label={t("tools.cafePlanner.students.add", {
                name: student.name,
              })}
              title={student.name}
              className="block rounded-full outline-none hover:ring-2 hover:ring-primary focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onAdd(student)}
            >
              <StudentIcon
                student={student}
                className="size-9 pointer-coarse:size-11"
                loading="lazy"
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StudentsPanel({
  characterIds,
  layout,
  activity,
  areGuests,
  onAdd,
  onRemove,
  onDismissGuests,
}: StudentsPanelProps) {
  const t = useTranslations();

  const { index } = useCafeData();

  const studentsById = useCafeStudents();

  const available = usePlaceableStudents(characterIds);

  const present = characterIds.flatMap((id) => studentsById.get(id) ?? []);

  const suggested = useMemo(() => {
    const interacting = new Set(
      usablePieces(layout).flatMap(({ pieceId }) =>
        (index.get(pieceId)?.interactions ?? []).flatMap(
          ({ characterIds: users, optionalIds = [] }) => [
            ...users,
            ...optionalIds,
          ],
        ),
      ),
    );

    return available.filter(({ schaleDbId }) => interacting.has(schaleDbId));
  }, [
    available,
    layout,
    index,
  ]);

  const isFull = characterIds.length >= MAX_LAYOUT_STUDENTS;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
      {areGuests && (
        <div className="flex flex-col items-start gap-2 rounded-md bg-muted p-3 text-sm">
          <p>{t("tools.cafePlanner.students.guests")}</p>

          <Button size="sm" variant="outline" onClick={onDismissGuests}>
            {t("tools.cafePlanner.students.dismissGuests")}
          </Button>
        </div>
      )}

      <section className="flex flex-col gap-1">
        <div className="flex min-h-9 items-center justify-between gap-2">
          <h2 className="text-sm font-medium">
            {t("tools.cafePlanner.students.count", {
              count: present.length,
              max: MAX_LAYOUT_STUDENTS,
            })}
          </h2>

          {!isFull && (
            <StudentPicker
              students={available}
              placeholder={t("tools.cafePlanner.students.search")}
              onStudentSelected={({ schaleDbId }) =>
                onAdd(schaleDbId, "search")
              }
            >
              <Button size="sm" variant="outline">
                <UserPlusIcon />
                {t("tools.cafePlanner.students.addStudent")}
              </Button>
            </StudentPicker>
          )}
        </div>

        {present.length > 0 ? (
          <ul className="flex flex-col">
            {present.map((student) => (
              <StudentRow
                key={student.id}
                student={student}
                activity={activity.get(student.schaleDbId)}
                onRemove={() => onRemove(student.schaleDbId)}
              />
            ))}
          </ul>
        ) : (
          <p className="py-2 text-sm text-muted-foreground">
            {t("tools.cafePlanner.students.empty")}
          </p>
        )}
      </section>

      {present.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("tools.cafePlanner.students.headpatHint")}
        </p>
      )}

      {!isFull && suggested.length > 0 && (
        <Suggestions
          students={suggested}
          onAdd={({ schaleDbId }) => onAdd(schaleDbId, "furniture")}
        />
      )}
    </div>
  );
}
