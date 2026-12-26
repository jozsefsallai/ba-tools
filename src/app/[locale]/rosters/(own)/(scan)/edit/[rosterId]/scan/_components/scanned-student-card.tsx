"use client";

import { CheckIcon, ChevronDownIcon, ImageIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RosterItem } from "@/app/[locale]/rosters/(own)/_components/roster-item-editor";
import { ScannedStudentFields } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scanned-student-fields";
import type {
  RosterReading,
  ScannedStudent,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type {
  RosterScreenshotScan,
  ScannedField,
  ScanRegion,
} from "@/lib/roster-scan/types";
import type { GameServer } from "@/lib/types";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

const REGION_FIELDS: Record<ScanRegion, ScannedField[]> = {
  profile: [
    "level",
    "relationshipRank",
    "starLevel",
  ],
  talents: [
    "hpLevel",
    "attackLevel",
    "healLevel",
  ],
  skills: [
    "ex",
    "basic",
    "enhanced",
    "sub",
  ],
  weapon: [
    "ueLevel",
  ],
  gear: [
    "equipmentSlot1",
    "equipmentSlot2",
    "equipmentSlot3",
    "equipmentSlot4",
  ],
};

const REGIONS = Object.keys(REGION_FIELDS) as ScanRegion[];

export type ScannedStudentCardProps = {
  scanned: ScannedStudent;
  gameServer: GameServer;
  students: LayoutStudent[];
  label: (reading: RosterReading) => string;
  onSelectStudent: (id: string, studentId: string) => void;
  onEdit: (id: string, changes: Partial<RosterItem>) => void;
  onConfirm: (ids: string[]) => void;
  onView: (id: string) => void;
  onRemove: (id: string) => void;
};

type StudentButtonProps = Pick<ScannedStudentCardProps, "students"> & {
  student: LayoutStudent | null;
  doubtful: boolean;
  onSelect: (student: LayoutStudent) => void;
};

type ScreenshotStripProps = {
  reading: RosterReading;
  scan: RosterScreenshotScan;
  region: ScanRegion;
};

function StudentButton({
  student,
  students,
  doubtful,
  onSelect,
}: StudentButtonProps) {
  const t = useTranslations();

  return (
    <StudentPicker
      students={students}
      onStudentSelected={onSelect}
      className="w-[200px] md:w-[250px]"
    >
      <Button
        type="button"
        variant={doubtful ? "outline" : "ghost"}
        size="sm"
        title={student?.name}
        className={cn(
          "h-9 min-w-0 shrink justify-start gap-2 px-1.5 text-left",
          doubtful && "border-amber-500 ring-1 ring-amber-500",
        )}
      >
        {student && (
          <img
            src={buildStudentIconUrl(student)}
            alt=""
            loading="lazy"
            className="size-8 shrink-0 rounded-sm object-cover"
          />
        )}

        <span className="truncate">
          {student?.name.split(" / ")[0] ??
            t("tools.roster.scan.check.selectStudent")}
        </span>

        <ChevronDownIcon className="text-muted-foreground size-3.5" />
      </Button>
    </StudentPicker>
  );
}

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

export function ScannedStudentCard({
  scanned,
  gameServer,
  students,
  label,
  onSelectStudent,
  onEdit,
  onConfirm,
  onView,
  onRemove,
}: ScannedStudentCardProps) {
  const t = useTranslations();

  const { reading, scan, item, needsCheck, status, replaces } = scanned;

  const viewLabel = t("tools.inventoryScanner.missing.show", {
    name: label(reading),
  });

  const strips = REGIONS.filter(
    (region) =>
      region === "profile" ||
      REGION_FIELDS[region].some((field) => scan.uncertain.includes(field)),
  );

  return (
    <article
      className={cn(
        "flex h-full flex-col gap-1.5 rounded-md border p-2",
        needsCheck && "border-amber-500/60",
      )}
    >
      {needsCheck && (
        <button
          type="button"
          onClick={() => onView(reading.id)}
          aria-label={viewLabel}
          className="focus-visible:ring-ring flex cursor-zoom-in flex-col gap-0.5 overflow-hidden rounded-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          {strips.map((region) => (
            <ScreenshotStrip
              key={region}
              reading={reading}
              scan={scan}
              region={region}
            />
          ))}
        </button>
      )}

      <div className="flex min-w-0 items-center gap-1">
        <StudentButton
          student={item?.student ?? null}
          students={students}
          doubtful={needsCheck && scanned.studentUncertain}
          onSelect={(student) => onSelectStudent(reading.id, student.id)}
        />

        <span className="text-muted-foreground ml-auto shrink-0 pl-1 text-xs">
          {item && !needsCheck && t(`tools.roster.scan.status.${status}`)}
        </span>

        {!needsCheck && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="text-muted-foreground"
            aria-label={viewLabel}
            title={viewLabel}
            onClick={() => onView(reading.id)}
          >
            <ImageIcon />
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground"
          aria-label={t("tools.inventoryScanner.input.remove")}
          title={t("tools.inventoryScanner.input.remove")}
          onClick={() => onRemove(reading.id)}
        >
          <XIcon />
        </Button>
      </div>

      {item && (
        <ScannedStudentFields
          scanned={scanned}
          item={item}
          gameServer={gameServer}
          onEdit={(changes) => onEdit(reading.id, changes)}
        />
      )}

      {replaces.length > 0 && (
        <p className="text-muted-foreground text-xs">
          {t("tools.roster.scan.results.replaces", {
            screenshots: replaces.map(label).join(", "),
          })}
        </p>
      )}

      {needsCheck && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!item}
          className="mt-auto"
          onClick={() =>
            onConfirm([
              reading.id,
            ])
          }
        >
          <CheckIcon />
          {t("tools.inventoryScanner.check.confirm")}
        </Button>
      )}
    </article>
  );
}
