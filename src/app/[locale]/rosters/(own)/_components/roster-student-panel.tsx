"use client";

import { ChevronsUpIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { RosterBuildFields } from "@/app/[locale]/rosters/(own)/_components/roster-build-fields";
import {
  maxedBuild,
  type RosterItem,
  studentShortName,
} from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BORROW_SLOT_GAMEMODE_NAMES,
  BORROW_SLOT_GAMEMODES,
  type BorrowSlotGameMode,
  type GameServer,
} from "@/lib/types";

const NOT_FEATURED = "none";

type RosterStudentPanelProps = {
  item: RosterItem;
  gameServer: GameServer;
  onEdit: (changes: Partial<RosterItem>) => void;
};

type RosterStudentActionsProps = RosterStudentPanelProps & {
  onRemove: () => void;
};

type BorrowSlotFieldProps = {
  value: BorrowSlotGameMode | null;
  onChange: (value: BorrowSlotGameMode | null) => void;
};

function BorrowSlotField({ value, onChange }: BorrowSlotFieldProps) {
  const t = useTranslations();

  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {t("tools.roster.rosterItemEditor.featuredBorrowSlot")}
      </label>

      <Select
        value={value ?? NOT_FEATURED}
        onValueChange={(mode) =>
          onChange(mode === NOT_FEATURED ? null : (mode as BorrowSlotGameMode))
        }
      >
        <SelectTrigger
          id={id}
          className="w-full min-w-0 [&>span]:block [&>span]:truncate"
        >
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value={NOT_FEATURED}>
            {t("tools.roster.rosterItemEditor.notFeatured")}
          </SelectItem>

          {BORROW_SLOT_GAMEMODES.map((mode) => (
            <SelectItem key={mode} value={mode}>
              {BORROW_SLOT_GAMEMODE_NAMES[mode]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function RosterStudentPanel({
  item,
  gameServer,
  onEdit,
}: RosterStudentPanelProps) {
  return (
    <>
      <div className="flex items-center gap-4">
        <StudentIconTile
          student={item.student}
          className="ml-1.5 size-14 rounded-md"
        />

        <h2 className="min-w-0 text-xl leading-tight font-bold">
          {studentShortName(item.student)}
        </h2>
      </div>

      <RosterBuildFields
        item={item}
        gameServer={gameServer}
        onChange={onEdit}
      />

      <BorrowSlotField
        value={item.featuredBorrowSlot}
        onChange={(featuredBorrowSlot) =>
          onEdit({
            featuredBorrowSlot,
          })
        }
      />
    </>
  );
}

export function RosterStudentActions({
  item,
  gameServer,
  onEdit,
  onRemove,
}: RosterStudentActionsProps) {
  const t = useTranslations();

  return (
    <div className="flex items-center justify-between gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onEdit(maxedBuild(item, gameServer))}
      >
        <ChevronsUpIcon />
        {t("tools.roster.editor.maxStudent")}
      </Button>

      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
        onClick={onRemove}
      >
        <Trash2Icon />
        {t("tools.roster.editor.removeStudent")}
      </Button>
    </div>
  );
}
