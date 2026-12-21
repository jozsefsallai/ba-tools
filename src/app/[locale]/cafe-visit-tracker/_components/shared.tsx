"use client";

import { useQuery } from "convex/react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useStudents } from "@/hooks/use-students";
import { CAFES, type CafeNumber } from "@/lib/cafe-visits/cafes";
import { CAFE_CYCLE_MS } from "@/lib/cafe-visits/cycles";
import type { InteractiveFurniture } from "@/lib/data/furniture.server";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { browserTimeZone } from "@/lib/date";
import { getStudentModeAliases } from "@/lib/student-utils";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

export type CafeFilter = "all" | `${CafeNumber}`;

type CafeFilterToggleProps = {
  value: CafeFilter;
  onChange: (value: CafeFilter) => void;
};

type VisitorIconsProps = {
  studentIds: string[];
  slots?: number;
  highlightedIds?: string[];
  className?: string;
};

export function useCafeAccount(accountId: Id<"cafeAccount">) {
  return useQuery(api.cafeVisits.getAccount, {
    accountId,
  });
}

export function useCafeFurniturePlacements(accountId: Id<"cafeAccount">) {
  return useQuery(api.cafeVisits.getFurniture, {
    accountId,
  });
}

export function useCafeStudentAliases() {
  const { students } = useStudents();

  return useMemo(
    () => getStudentModeAliases(students),
    [
      students,
    ],
  );
}

export function useCafeFurniture(furniture: InteractiveFurniture[]) {
  const aliases = useCafeStudentAliases();

  return useMemo(
    () =>
      furniture.map((piece) => ({
        ...piece,
        studentIds: [
          ...new Set(piece.studentIds.map((id) => aliases.get(id) ?? id)),
        ],
      })),
    [
      furniture,
      aliases,
    ],
  );
}

export function matchesCafeFilter(filter: CafeFilter, cafe: CafeNumber) {
  return filter === "all" || filter === String(cafe);
}

export function CafeFilterToggle({ value, onChange }: CafeFilterToggleProps) {
  const t = useTranslations();

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={value}
      onValueChange={(next) => {
        if (next) {
          onChange(next as CafeFilter);
        }
      }}
    >
      <ToggleGroupItem value="all">
        {t("tools.cafeVisitTracker.statistics.bothCafes")}
      </ToggleGroupItem>

      {CAFES.map((cafe) => (
        <ToggleGroupItem key={cafe} value={String(cafe)}>
          {t("tools.cafeVisitTracker.cafeNumber", {
            number: cafe,
          })}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function useServerStudents(
  gameServer: Doc<"cafeAccount">["gameServer"],
) {
  const { students } = useStudents();
  const aliases = useCafeStudentAliases();

  return useMemo(
    () =>
      students.filter(
        (student: LayoutStudent) =>
          !aliases.has(student.id) &&
          (gameServer === "JP"
            ? student.isReleasedJP
            : student.isReleasedGlobal),
      ),
    [
      students,
      aliases,
      gameServer,
    ],
  );
}

export function useCycleFormatter() {
  const format = useFormatter();

  return function formatCycle(cycleStart: number) {
    const timeZone = browserTimeZone();

    const start = format.dateTime(cycleStart, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    });

    const end = format.dateTime(cycleStart + CAFE_CYCLE_MS, {
      timeStyle: "short",
      timeZone,
    });

    return `${start} – ${end}`;
  };
}

export function VisitorIcons({
  studentIds,
  slots = 0,
  highlightedIds = [],
  className,
}: VisitorIconsProps) {
  const { studentMap } = useStudents();

  const empty = Math.max(0, slots - studentIds.length);

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      {studentIds.map((studentId) => {
        const student = studentMap[studentId];

        if (!student) {
          return <div key={studentId} className="size-9 rounded-sm bg-muted" />;
        }

        return (
          <StudentIconTile
            key={studentId}
            student={student}
            alt={student.name}
            className={cn(
              "size-9",
              highlightedIds.includes(studentId) &&
                "ring-2 ring-amber-500 dark:ring-amber-400",
            )}
          />
        );
      })}

      {Array.from(
        {
          length: empty,
        },
        (_, index) => (
          <div
            key={index}
            className="size-9 skew-x-[-11deg] rounded-sm border border-dashed"
          />
        ),
      )}
    </div>
  );
}
