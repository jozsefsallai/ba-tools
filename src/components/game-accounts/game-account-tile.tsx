"use client";

import { StudentIconTile } from "@/components/common/student-icon-tile";
import { useStudents } from "@/hooks/use-students";
import type { GameAccountFields } from "@/lib/game-accounts/groups";
import { cn } from "@/lib/utils";

type GameAccountTileProps = {
  account: Pick<GameAccountFields, "gameServer" | "studentRepId">;
  className?: string;
};

export function GameAccountTile({ account, className }: GameAccountTileProps) {
  const { studentMap } = useStudents();

  const student = account.studentRepId
    ? studentMap[account.studentRepId]
    : undefined;

  if (student) {
    return (
      <StudentIconTile student={student} className={cn("size-8", className)} />
    );
  }

  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 skew-x-[-11deg] items-center justify-center rounded-sm border border-black bg-muted dark:border-white",
        className,
      )}
    >
      <span className="skew-x-[11deg] font-nexon-football-gothic text-xs leading-none">
        {account.gameServer.slice(0, 2).toUpperCase()}
      </span>
    </span>
  );
}
