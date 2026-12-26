"use client";

import { CheckIcon, ImageIcon, PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  type RosterItem,
  studentShortName,
} from "@/app/[locale]/rosters/_lib/roster-items";
import {
  type BuildSection,
  RosterBuildFields,
} from "@/app/[locale]/rosters/(own)/_components/roster-build-fields";
import { AddScanButton } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scanner-feedback";
import type {
  RosterReading,
  ScannedStudent,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type {
  RosterScreenshotScan,
  ScannedField,
  ScanRegion,
} from "@/lib/roster-scan/types";
import { lacksWeapon } from "@/lib/roster-scan/weapon";
import type { GameServer } from "@/lib/types";
import { cn } from "@/lib/utils";

const NO_FIELDS: ScannedField[] = [];

const SKILL_FIELDS: ScannedField[] = [
  "ex",
  "basic",
  "enhanced",
  "sub",
];

const EQUIPMENT_FIELDS: ScannedField[] = [
  "equipmentSlot1",
  "equipmentSlot2",
  "equipmentSlot3",
  "equipmentSlot4",
];

const TALENT_FIELDS: ScannedField[] = [
  "hpLevel",
  "attackLevel",
  "healLevel",
];

type ScannedStudentPanelProps = {
  scanned: ScannedStudent;
  gameServer: GameServer;
  students: LayoutStudent[];
  modal: boolean;
  label: (reading: RosterReading) => string;
  onSelectStudent: (student: LayoutStudent) => void;
  onEdit: (changes: Partial<RosterItem>) => void;
  /** Leave out when the whole screenshot is already next to the panel */
  onView?: () => void;
};

type ConfirmButtonProps = {
  scanned: ScannedStudent;
  hasMoreToCheck: boolean;
  onConfirm: () => void;
};

type ScannedStudentActionsProps = ConfirmButtonProps & {
  onView: () => void;
  onRemove: () => void;
};

type ScreenshotPartsProps = {
  reading: RosterReading;
  scan: RosterScreenshotScan;
  regions: ScanRegion[];
  viewLabel: string;
  onView?: () => void;
  children?: ReactNode;
};

type ScreenshotStripProps = {
  reading: RosterReading;
  scan: RosterScreenshotScan;
  region: ScanRegion;
};

function ScreenshotStrip({ reading, scan, region }: ScreenshotStripProps) {
  const { x, y, width, height } = scan.regions[region];

  return (
    <span
      aria-hidden
      className="block w-full"
      style={{
        aspectRatio: `${width} / ${height}`,
        backgroundImage: `url(${reading.url})`,
        backgroundSize: `${(scan.width / width) * 100}% ${(scan.height / height) * 100}%`,
        backgroundPosition: `${(x / (scan.width - width)) * 100}% ${(y / (scan.height - height)) * 100}%`,
      }}
    />
  );
}

function ScreenshotParts({
  reading,
  scan,
  regions,
  viewLabel,
  onView,
  children,
}: ScreenshotPartsProps) {
  if (!onView) {
    return children;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={onView}
        aria-label={viewLabel}
        className="focus-visible:ring-ring flex cursor-zoom-in flex-col gap-0.5 overflow-hidden rounded-md focus-visible:ring-2 focus-visible:outline-none"
      >
        {regions.map((region) => (
          <ScreenshotStrip
            key={region}
            reading={reading}
            scan={scan}
            region={region}
          />
        ))}
      </button>

      {children}
    </div>
  );
}

function PanelHint({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground text-xs">{children}</p>;
}

export function ScannedStudentPanel({
  scanned,
  gameServer,
  students,
  modal,
  label,
  onSelectStudent,
  onEdit,
  onView,
}: ScannedStudentPanelProps) {
  const t = useTranslations();

  const { reading, scan, item, current, needsCheck, replaces } = scanned;

  const doubtful = needsCheck ? scan.uncertain : NO_FIELDS;

  const partsProps = {
    reading,
    scan,
    viewLabel: t("tools.inventoryScanner.missing.show", {
      name: label(reading),
    }),
    onView,
  };

  function isDoubtful(fields: ScannedField[]) {
    return fields.some((field) => doubtful.includes(field));
  }

  function profileParts() {
    const weaponMissing = item !== null && lacksWeapon(item);

    return (
      <ScreenshotParts
        {...partsProps}
        regions={
          isDoubtful([
            "ueLevel",
          ])
            ? [
                "profile",
                "weapon",
              ]
            : [
                "profile",
              ]
        }
      >
        {weaponMissing && (
          <PanelHint>{t("tools.roster.scan.check.weapon")}</PanelHint>
        )}
      </ScreenshotParts>
    );
  }

  const evidence: Partial<Record<BuildSection, ReactNode>> = {
    profile: needsCheck && profileParts(),
    skills: isDoubtful(SKILL_FIELDS) && (
      <ScreenshotParts
        {...partsProps}
        regions={[
          "skills",
        ]}
      />
    ),
    equipment: isDoubtful(EQUIPMENT_FIELDS) && (
      <ScreenshotParts
        {...partsProps}
        regions={[
          "gear",
        ]}
      >
        {reading.video && (
          <PanelHint>{t("tools.roster.scan.check.recording")}</PanelHint>
        )}
      </ScreenshotParts>
    ),
    talents: isDoubtful(TALENT_FIELDS) && (
      <ScreenshotParts
        {...partsProps}
        regions={[
          "talents",
        ]}
      />
    ),
  };

  return (
    <>
      <div className="flex items-center gap-4">
        {item && (
          <StudentIconTile
            student={item.student}
            className="ml-1.5 size-14 rounded-md"
          />
        )}

        <div className="flex min-w-0 flex-col items-start gap-1">
          <h2 className="text-xl leading-tight font-bold">
            {item
              ? studentShortName(item.student)
              : t("tools.roster.scan.check.unknown")}
          </h2>

          <StudentPicker
            students={students}
            onStudentSelected={onSelectStudent}
            modal={modal}
            className="w-[min(18rem,calc(100vw-2rem))]"
          >
            <Button
              variant={item ? "ghost" : "default"}
              size={item ? "xs" : "sm"}
              className={cn(
                item && "text-muted-foreground -ml-1.5",
                needsCheck &&
                  item &&
                  scanned.studentUncertain &&
                  "text-foreground ml-0 ring-1 ring-amber-500",
              )}
            >
              <PencilIcon />

              {item
                ? t("tools.roster.scan.check.changeStudent")
                : t("tools.roster.scan.check.selectStudent")}
            </Button>
          </StudentPicker>
        </div>

        <AddScanButton reading={reading} label={label(reading)} />
      </div>

      {item ? (
        <RosterBuildFields
          item={item}
          gameServer={gameServer}
          before={current}
          doubtful={doubtful}
          evidence={evidence}
          onChange={onEdit}
        />
      ) : (
        evidence.profile
      )}

      {replaces.length > 0 && (
        <PanelHint>
          {t("tools.roster.scan.results.replaces", {
            screenshots: replaces.map(label).join(", "),
          })}
        </PanelHint>
      )}
    </>
  );
}

export function ConfirmButton({
  scanned,
  hasMoreToCheck,
  onConfirm,
}: ConfirmButtonProps) {
  const t = useTranslations();

  return (
    <Button className="flex-1" disabled={!scanned.item} onClick={onConfirm}>
      <CheckIcon />

      {hasMoreToCheck
        ? t("tools.roster.scan.check.confirmNext")
        : t("tools.roster.scan.check.confirm")}
    </Button>
  );
}

export function ScannedStudentActions({
  scanned,
  hasMoreToCheck,
  onConfirm,
  onView,
  onRemove,
}: ScannedStudentActionsProps) {
  const t = useTranslations();

  return (
    <div className="flex gap-2">
      {scanned.needsCheck ? (
        <ConfirmButton
          scanned={scanned}
          hasMoreToCheck={hasMoreToCheck}
          onConfirm={onConfirm}
        />
      ) : (
        <Button variant="outline" className="flex-1" onClick={onView}>
          <ImageIcon />
          {t("tools.roster.scan.results.viewScreenshot")}
        </Button>
      )}

      <Button
        variant="ghost"
        className="text-muted-foreground"
        onClick={onRemove}
      >
        {t("tools.roster.scan.results.leaveOut")}
      </Button>
    </div>
  );
}
