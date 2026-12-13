"use client";

import { GripVerticalIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ChangeEvent, type HTMLAttributes, memo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LayoutStudent } from "@/lib/data/layout-students";
import {
  BORROW_SLOT_GAMEMODE_NAMES,
  BORROW_SLOT_GAMEMODES,
  type BorrowSlotGameMode,
  type GameServer,
  STAR_LEVELS,
  type StarLevel,
  UE_LEVELS,
  type UELevel,
} from "@/lib/types";
import { buildStudentPortraitUrl } from "@/lib/url";

export type RosterItem = {
  student: LayoutStudent;
  starLevel: StarLevel;
  ueLevel: UELevel | null;
  level: number;
  relationshipRank: number;
  ex: number;
  basic: number;
  enhanced: number;
  sub: number;
  equipmentSlot1: number;
  equipmentSlot2: number;
  equipmentSlot3: number;
  equipmentSlot4: number;
  attackLevel: number;
  hpLevel: number;
  healLevel: number;
  featuredBorrowSlot: BorrowSlotGameMode | null;
};

export type RosterItemEditorProps = {
  gameServer: GameServer;
  rosterItem: RosterItem;
  updateRosterItem: (
    studentId: string,
    updatedItem: Partial<RosterItem>,
  ) => void;
  onRemove: (studentId: string) => void;
  dragHandleProps?: HTMLAttributes<HTMLButtonElement>;
};

type NumericRosterField = Exclude<
  keyof RosterItem,
  "student" | "starLevel" | "ueLevel" | "featuredBorrowSlot"
>;

type NumberFieldProps = {
  label: string;
  placeholder?: string;
  min: number;
  max: number;
  value: number | undefined;
  onChange: (value: number) => void;
};

function rosterItemEditorPropsAreEqual(
  prev: RosterItemEditorProps,
  next: RosterItemEditorProps,
): boolean {
  return (
    prev.gameServer === next.gameServer &&
    prev.rosterItem === next.rosterItem &&
    prev.updateRosterItem === next.updateRosterItem &&
    prev.onRemove === next.onRemove
  );
}

function hasBondGearOnServer(student: LayoutStudent, gameServer: GameServer) {
  if (gameServer === "JP") {
    return student.hasBondGearJP;
  }

  if (gameServer === "CN") {
    return student.hasBondGearCN;
  }

  return student.hasBondGearGlobal;
}

function NumberField({
  label,
  placeholder,
  min,
  max,
  value,
  onChange,
}: NumberFieldProps) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const next = Number(event.target.value);

    if (next < min || next > max) {
      return;
    }

    onChange(next);
  }

  return (
    <div className="flex flex-col">
      <Label className="text-[10px]">{label}</Label>

      <Input
        placeholder={placeholder}
        type="number"
        min={min}
        max={max}
        value={value ?? ""}
        onChange={handleChange}
        className="w-full py-1 px-2 h-auto"
      />
    </div>
  );
}

export const RosterItemEditor = memo(function RosterItemEditor({
  gameServer,
  rosterItem,
  updateRosterItem,
  onRemove,
  dragHandleProps,
}: RosterItemEditorProps) {
  const t = useTranslations();

  const { student } = rosterItem;
  const displayName = student.name.split(" / ")[0];
  const hasBondItem = hasBondGearOnServer(student, gameServer);

  function update(changes: Partial<RosterItem>) {
    updateRosterItem(student.id, changes);
  }

  function setField(field: NumericRosterField) {
    return (value: number) =>
      update({
        [field]: value,
      });
  }

  function handleMaxButtonClick() {
    update({
      level: 90,
      starLevel: 5,
      ueLevel: 4,
      relationshipRank: 50,
      ex: 5,
      basic: 10,
      enhanced: 10,
      sub: 10,
      equipmentSlot1: 10,
      equipmentSlot2: 10,
      equipmentSlot3: 10,
      equipmentSlot4: hasBondItem ? 2 : undefined,
      attackLevel: 25,
      hpLevel: 25,
      healLevel: 25,
    });
  }

  return (
    <div className="flex items-start gap-4 md:gap-6 bg-card border rounded-md p-4">
      <div className="flex flex-col gap-2">
        <img
          src={buildStudentPortraitUrl(student)}
          alt={displayName}
          className="w-12"
        />

        <Button
          onClick={handleMaxButtonClick}
          variant="outline"
          size="sm"
          className="w-12 text-xs"
        >
          {t("tools.roster.rosterItemEditor.max")}
        </Button>

        {dragHandleProps && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-12 cursor-grab active:cursor-grabbing"
            aria-label={t("tools.roster.editor.reorderStudent")}
            {...dragHandleProps}
          >
            <GripVerticalIcon />
          </Button>
        )}
      </div>

      <div className="flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="md:text-xl font-bold truncate">{displayName}</div>

          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            onClick={() => onRemove(student.id)}
            aria-label={t("tools.roster.editor.removeStudent")}
          >
            <XIcon />
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-4 items-center gap-1">
            <NumberField
              label={t("tools.roster.rosterItemEditor.level")}
              min={1}
              max={90}
              value={rosterItem.level}
              onChange={setField("level")}
            />

            <div className="flex flex-col">
              <Label className="text-[10px]">
                {t("tools.roster.rosterItemEditor.star")}
              </Label>

              <Select
                value={rosterItem.starLevel.toString()}
                onValueChange={(value) =>
                  update({
                    starLevel: Number.parseInt(value, 10) as StarLevel,
                  })
                }
              >
                <SelectTrigger className="w-full py-1 px-2 h-auto">
                  {rosterItem.starLevel ? (
                    <SelectValue />
                  ) : (
                    t("common.notAvailable")
                  )}
                </SelectTrigger>

                <SelectContent>
                  {STAR_LEVELS.map((level) => (
                    <SelectItem key={level} value={level.toString()}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col">
              <Label className="text-[10px]">
                {t("tools.roster.rosterItemEditor.ue")}
              </Label>

              <Select
                value={rosterItem.ueLevel?.toString() ?? ""}
                onValueChange={(value) =>
                  update({
                    ueLevel:
                      value === "_"
                        ? null
                        : (Number.parseInt(value, 10) as UELevel),
                  })
                }
              >
                <SelectTrigger className="w-full py-1 px-2 h-auto">
                  {rosterItem.ueLevel ? (
                    <SelectValue />
                  ) : (
                    t("common.notAvailable")
                  )}
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="_">-</SelectItem>

                  {UE_LEVELS.map((level) => (
                    <SelectItem key={level} value={level.toString()}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <NumberField
              label={t("tools.roster.rosterItemEditor.bond")}
              min={1}
              max={100}
              value={rosterItem.relationshipRank}
              onChange={setField("relationshipRank")}
            />
          </div>

          <div className="grid grid-cols-5 items-center gap-1">
            <Label className="text-xs pt-[15px]">
              {t("tools.roster.rosterItemEditor.skills")}
            </Label>

            <NumberField
              label={t("tools.roster.rosterItemEditor.ex")}
              placeholder={t("tools.roster.rosterItemEditor.ex")}
              min={1}
              max={5}
              value={rosterItem.ex}
              onChange={setField("ex")}
            />

            <NumberField
              label={t("tools.roster.rosterItemEditor.basic")}
              placeholder={t("tools.roster.rosterItemEditor.basic")}
              min={1}
              max={10}
              value={rosterItem.basic}
              onChange={setField("basic")}
            />

            <NumberField
              label={t("tools.roster.rosterItemEditor.enhanced")}
              placeholder={t("tools.roster.rosterItemEditor.enh")}
              min={1}
              max={10}
              value={rosterItem.enhanced}
              onChange={setField("enhanced")}
            />

            <NumberField
              label={t("tools.roster.rosterItemEditor.sub")}
              placeholder={t("tools.roster.rosterItemEditor.sub")}
              min={1}
              max={10}
              value={rosterItem.sub}
              onChange={setField("sub")}
            />
          </div>

          <div className="grid grid-cols-5 items-center gap-1">
            <Label className="text-xs pt-[15px]">
              {t("tools.roster.rosterItemEditor.equipment")}
            </Label>

            <NumberField
              label={
                student.equipment[0] ?? t("tools.roster.rosterItemEditor.slot1")
              }
              placeholder={
                student.equipment[0] ?? t("tools.roster.rosterItemEditor.s1")
              }
              min={0}
              max={10}
              value={rosterItem.equipmentSlot1}
              onChange={setField("equipmentSlot1")}
            />

            <NumberField
              label={
                student.equipment[1] ?? t("tools.roster.rosterItemEditor.slot2")
              }
              placeholder={
                student.equipment[1] ?? t("tools.roster.rosterItemEditor.s2")
              }
              min={0}
              max={10}
              value={rosterItem.equipmentSlot2}
              onChange={setField("equipmentSlot2")}
            />

            <NumberField
              label={
                student.equipment[2] ?? t("tools.roster.rosterItemEditor.slot3")
              }
              placeholder={
                student.equipment[2] ?? t("tools.roster.rosterItemEditor.s3")
              }
              min={0}
              max={10}
              value={rosterItem.equipmentSlot3}
              onChange={setField("equipmentSlot3")}
            />

            {hasBondItem && (
              <NumberField
                label={
                  student.equipment[3] ??
                  t("tools.roster.rosterItemEditor.bondItem")
                }
                placeholder={t("tools.roster.rosterItemEditor.bg")}
                min={0}
                max={2}
                value={rosterItem.equipmentSlot4}
                onChange={setField("equipmentSlot4")}
              />
            )}
          </div>

          <div className="grid grid-cols-5 items-center gap-1">
            <Label className="text-xs pt-[15px]">
              {t("tools.roster.rosterItemEditor.talent")}
            </Label>

            <NumberField
              label={t("tools.roster.rosterItemEditor.attack")}
              placeholder={t("tools.roster.rosterItemEditor.atk")}
              min={0}
              max={25}
              value={rosterItem.attackLevel}
              onChange={setField("attackLevel")}
            />

            <NumberField
              label={t("tools.roster.rosterItemEditor.hp")}
              placeholder={t("tools.roster.rosterItemEditor.hp")}
              min={0}
              max={25}
              value={rosterItem.hpLevel}
              onChange={setField("hpLevel")}
            />

            <NumberField
              label={t("tools.roster.rosterItemEditor.healing")}
              placeholder={t("tools.roster.rosterItemEditor.heal")}
              min={0}
              max={25}
              value={rosterItem.healLevel}
              onChange={setField("healLevel")}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label className="text-xs">
              {t("tools.roster.rosterItemEditor.featuredBorrowSlot")}
            </Label>

            <Select
              value={rosterItem.featuredBorrowSlot ?? ""}
              onValueChange={(value) =>
                update({
                  featuredBorrowSlot:
                    value === "_" ? null : (value as BorrowSlotGameMode),
                })
              }
            >
              <SelectTrigger className="w-full py-1 px-2 h-auto">
                {rosterItem.featuredBorrowSlot ? (
                  <SelectValue />
                ) : (
                  t("tools.roster.rosterItemEditor.none")
                )}
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="_">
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
        </div>
      </div>
    </div>
  );
}, rosterItemEditorPropsAreEqual);
