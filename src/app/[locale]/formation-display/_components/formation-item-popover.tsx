"use client";

import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import type { StudentItem } from "@/app/[locale]/formation-display/_components/formation-preview";
import {
  StarLevelInput,
  type StarLevelInputValue,
} from "@/components/common/star-level-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PopoverContent } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useStudents } from "@/hooks/use-students";
import { getStudentModeLabels, getStudentModes } from "@/lib/student-utils";
import type { Student } from "@/lib/types";

function isFormationPreviewAnchorTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    target.closest("[data-formation-preview-anchor]")
  );
}

export type FormationItemPopoverProps = {
  item: StudentItem;
  onWantsToRemove: (itemId: string) => void;
  onWantsToUpdate: (
    itemId: string,
    data: Partial<Omit<StudentItem, "student" | "id">>,
  ) => void;
  onWantsToSwapStudent: (itemId: string, student: Student) => void;
  rowStudentIds: ReadonlySet<string>;
  disableStarter?: boolean;
};

export function FormationItemPopover({
  item,
  onWantsToRemove,
  onWantsToUpdate,
  onWantsToSwapStudent,
  rowStudentIds,
  disableStarter,
}: FormationItemPopoverProps) {
  const t = useTranslations();
  const { students } = useStudents();

  const modes = useMemo(
    () => (item.student ? getStudentModes(item.student, students) : []),
    [
      item.student,
      students,
    ],
  );

  const modeLabels = useMemo(
    () => getStudentModeLabels(modes),
    [
      modes,
    ],
  );

  const handleModeChange = useCallback(
    (studentId: string) => {
      const student = modes.find((mode) => mode.id === studentId);

      if (student && student.id !== item.student?.id) {
        onWantsToSwapStudent(item.id, student);
      }
    },
    [
      modes,
      onWantsToSwapStudent,
      item.id,
      item.student?.id,
    ],
  );

  const handleRemove = useCallback(() => {
    onWantsToRemove(item.id);
  }, [
    onWantsToRemove,
    item.id,
  ]);

  const handleLevelUpdate = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      if (event.target.value === "") {
        onWantsToUpdate(item.id, {
          level: undefined,
        });
        return;
      }
      const level = Number.parseInt(event.target.value, 10);
      if (!Number.isNaN(level)) {
        onWantsToUpdate(item.id, {
          level,
        });
      }
    },
    [
      onWantsToUpdate,
      item.id,
    ],
  );

  const handleStarsUpdate = useCallback(
    (value: StarLevelInputValue) => {
      onWantsToUpdate(item.id, {
        starLevel: value.starLevel,
        ueLevel: value.ueLevel,
      });
    },
    [
      onWantsToUpdate,
      item.id,
    ],
  );

  const handleBorrowedUpdate = useCallback(
    (checked: boolean) => {
      onWantsToUpdate(item.id, {
        borrowed: checked,
      });
    },
    [
      onWantsToUpdate,
      item.id,
    ],
  );

  const handleStarterUpdate = useCallback(
    (checked: boolean) => {
      onWantsToUpdate(item.id, {
        starter: checked,
        ...(checked
          ? {}
          : {
              starterOrder: undefined,
            }),
      });
    },
    [
      onWantsToUpdate,
      item.id,
    ],
  );

  return (
    <PopoverContent
      className="w-72 flex flex-col gap-3"
      onOpenAutoFocus={(e) => e.preventDefault()}
      onPointerDownOutside={(e) => {
        if (isFormationPreviewAnchorTarget(e.target)) {
          e.preventDefault();
        }
      }}
      onFocusOutside={(e) => {
        if (isFormationPreviewAnchorTarget(e.target)) {
          e.preventDefault();
        }
      }}
    >
      <div className="font-semibold text-base">
        {item.student?.name ?? "Empty"}
      </div>

      {item.student && (
        <>
          {modes.length > 0 && (
            <div className="flex flex-col gap-2">
              <Label className="shrink-0">
                {t("tools.formationDisplay.mode")}
              </Label>

              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                className="flex-wrap"
                value={item.student.id}
                onValueChange={handleModeChange}
              >
                {modes.map((mode, index) => (
                  <ToggleGroupItem
                    key={mode.id}
                    value={mode.id}
                    title={mode.name}
                    disabled={
                      mode.id !== item.student?.id && rowStudentIds.has(mode.id)
                    }
                  >
                    {modeLabels[index]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Label className="shrink-0" htmlFor={`pop-level-${item.id}`}>
              Level
            </Label>
            <Input
              id={`pop-level-${item.id}`}
              type="number"
              min={1}
              value={item.level ?? ""}
              onChange={handleLevelUpdate}
              className="flex-1"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label className="shrink-0">Stars</Label>

            <StarLevelInput
              className="flex-1 items-center"
              imageClassName="size-6"
              value={{
                starLevel: item.starLevel,
                ueLevel: item.ueLevel,
              }}
              onValueChanged={handleStarsUpdate}
            />
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id={`pop-borrowed-${item.id}`}
              checked={!!item.borrowed}
              onCheckedChange={handleBorrowedUpdate}
            />
            <Label htmlFor={`pop-borrowed-${item.id}`}>Borrowed</Label>
          </div>

          {!disableStarter && (
            <div className="flex items-center gap-2">
              <Switch
                id={`pop-starter-${item.id}`}
                checked={!!item.starter}
                onCheckedChange={handleStarterUpdate}
              />
              <Label htmlFor={`pop-starter-${item.id}`}>
                {t("tools.formationDisplay.starter")}
              </Label>
            </div>
          )}
        </>
      )}

      <Separator />

      <Button
        variant="destructive"
        size="sm"
        onClick={handleRemove}
        className="w-full"
      >
        <Trash2Icon className="size-4" />
        Remove
      </Button>
    </PopoverContent>
  );
}
