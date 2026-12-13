"use client";

import { PVPFormationEditorStrip } from "@/app/[locale]/pvp/_components/pvp-formation-editor-strip";
import {
  CLEARED_FORMATION_SLOT,
  PVPMatchFormationEditorItem,
} from "@/app/[locale]/pvp/_components/pvp-match-formation-editor-item";
import type { PVPFormationStudentItem } from "@/app/[locale]/pvp/_lib/types";
import { useStudents } from "@/hooks/use-students";
import type { LayoutStudent } from "@/lib/data/layout-students";

export type PVPMatchFormationEditorProps = {
  formation: PVPFormationStudentItem[];
  onUpdate(idx: number, item: Partial<PVPFormationStudentItem>): void;
  onMove(from: number, to: number): void;
  strikerPrefix?: "A" | "D";
  showDamage?: boolean;
};

// A slot offers its own student plus the students of its class that aren't in another slot.
function getSelectableStudents(
  students: LayoutStudent[],
  formation: PVPFormationStudentItem[],
  index: number,
) {
  const combatClass = index < 4 ? "Main" : "Support";

  return students.filter(
    (student) =>
      student.id === formation[index].student?.id ||
      (student.combatClass === combatClass &&
        !formation.some(
          (other, otherIndex) =>
            otherIndex !== index && other.student?.id === student.id,
        )),
  );
}

export function PVPMatchFormationEditor({
  formation,
  onUpdate,
  onMove,
  strikerPrefix,
  showDamage = true,
}: PVPMatchFormationEditorProps) {
  const { students } = useStudents();

  return (
    <PVPFormationEditorStrip
      formation={formation}
      onMove={onMove}
      onClear={(index) => onUpdate(index, CLEARED_FORMATION_SLOT)}
      renderItem={(item, index, id, triggerId) => (
        <PVPMatchFormationEditorItem
          id={id}
          triggerId={triggerId}
          item={item}
          index={index}
          strikerPrefix={strikerPrefix}
          onUpdate={onUpdate}
          showDamage={showDamage}
          students={getSelectableStudents(students, formation, index)}
        />
      )}
    />
  );
}
