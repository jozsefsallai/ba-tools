"use client";

import { CheckCheckIcon, ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { RosterTileGrid } from "@/app/[locale]/rosters/(own)/_components/roster-tile-grid";
import { RosterWorkspace } from "@/app/[locale]/rosters/(own)/_components/roster-workspace";
import {
  ShowBuildsSwitch,
  useShowBuilds,
} from "@/app/[locale]/rosters/(own)/_components/show-builds-switch";
import {
  type RosterItem,
  searchRosterItems,
  studentShortName,
} from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import { useStudentSelection } from "@/app/[locale]/rosters/(own)/_lib/use-student-selection";
import {
  ScannedStudentActions,
  ScannedStudentPanel,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scanned-student-panel";
import {
  isKnown,
  nextToCheck,
  type ScanGroup,
  toScanGroups,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scan-groups";
import type {
  RosterReading,
  ScannedStudent,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import { useScanNotes } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/use-scan-notes";
import { EmptyNotice } from "@/components/common/empty-state";
import { SearchBar } from "@/components/common/list-controls";
import { Button } from "@/components/ui/button";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { lacksWeapon } from "@/lib/roster-scan/weapon";
import type { GameServer } from "@/lib/types";
import { cn } from "@/lib/utils";

type ScanResultsProps = {
  scannedStudents: ScannedStudent[];
  missing: RosterItem[];
  readingVideo: boolean;
  gameServer: GameServer;
  students: LayoutStudent[];
  viewed: string | null;
  label: (reading: RosterReading) => string;
  onSelectStudent: (id: string, studentId: string) => void;
  onEdit: (id: string, changes: Partial<RosterItem>) => void;
  onConfirm: (ids: string[]) => void;
  onView: (id: string) => void;
  onRemove: (id: string) => void;
};

type GroupSectionProps = {
  group: ScanGroup;
  selected: string | null;
  showBuilds: boolean;
  onSelect: (id: string) => void;
  onConfirm: (ids: string[]) => void;
};

type MissingStudentsProps = {
  items: RosterItem[];
  open: boolean;
  showBuilds: boolean;
  onToggle?: () => void;
};

type GroupToggleProps = {
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

function idOf({ reading }: ScannedStudent) {
  return reading.id;
}

function ConfirmAll({
  students,
  onConfirm,
}: {
  students: ScannedStudent[];
  onConfirm: (ids: string[]) => void;
}) {
  const t = useTranslations();

  // Five stars without a weapon can't be right, so each has to be looked at
  const confirmable = students.filter(
    (scanned) => isKnown(scanned) && !lacksWeapon(scanned.item),
  );

  if (confirmable.length < 2) {
    return null;
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => onConfirm(confirmable.map(idOf))}
    >
      <CheckCheckIcon />

      {confirmable.length === students.length
        ? t("tools.roster.scan.check.confirmAll")
        : t("tools.roster.scan.check.confirmOthers", {
            count: confirmable.length,
          })}
    </Button>
  );
}

function GroupToggle({ open, onToggle, children }: GroupToggleProps) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="focus-visible:ring-ring flex cursor-pointer items-center gap-1.5 self-start rounded-sm text-left font-semibold focus-visible:ring-2 focus-visible:outline-none"
    >
      {children}

      <ChevronDownIcon
        className={cn(
          "text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none",
          open && "rotate-180",
        )}
      />
    </button>
  );
}

function MissingStudents({
  items,
  open,
  showBuilds,
  onToggle,
}: MissingStudentsProps) {
  const t = useTranslations();

  if (items.length === 0) {
    return null;
  }

  const title = t("tools.roster.scan.missing.title", {
    count: items.length,
  });

  return (
    <section className="flex flex-col gap-2">
      {onToggle ? (
        <GroupToggle open={open} onToggle={onToggle}>
          {title}
        </GroupToggle>
      ) : (
        <h2 className="font-semibold">{title}</h2>
      )}

      {open && (
        <>
          <p className="text-muted-foreground text-sm">
            {t("tools.roster.scan.missing.description")}
          </p>

          <RosterTileGrid
            entries={items.map((item) => ({
              id: item.student.id,
              item,
            }))}
            showBuilds={showBuilds}
          />
        </>
      )}
    </section>
  );
}

function GroupSection({
  group,
  selected,
  showBuilds,
  onSelect,
  onConfirm,
}: GroupSectionProps) {
  const t = useTranslations();

  const noteOf = useScanNotes();

  const { key, students } = group;

  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">
            {t(`tools.roster.scan.groups.${key}`, {
              count: students.length,
            })}
          </h2>

          {key === "check" && (
            <p className="text-muted-foreground text-sm">
              {t("tools.roster.scan.check.description")}
            </p>
          )}
        </div>

        {key === "check" && (
          <ConfirmAll students={students} onConfirm={onConfirm} />
        )}
      </div>

      <RosterTileGrid
        entries={students.map((scanned) => ({
          id: idOf(scanned),
          item: scanned.item,
          note: key === "reading" ? undefined : noteOf(scanned),
        }))}
        selected={selected}
        showBuilds={showBuilds}
        onSelect={onSelect}
      />
    </section>
  );
}

export function ScanResults({
  scannedStudents,
  missing,
  readingVideo,
  gameServer,
  students,
  viewed,
  label,
  onSelectStudent,
  onEdit,
  onConfirm,
  onView,
  onRemove,
}: ScanResultsProps) {
  const t = useTranslations();

  const [showBuilds, setShowBuilds] = useShowBuilds();

  const [search, setSearch] = useState("");
  const [showUnchanged, setShowUnchanged] = useState(false);
  const [showMissing, setShowMissing] = useState(false);

  const searching = search.trim() !== "";

  const groups = useMemo(
    () => toScanGroups(scannedStudents, readingVideo, search),
    [
      scannedStudents,
      readingVideo,
      search,
    ],
  );

  const unchanged = groups.find(({ key }) => key === "unchanged");
  const unchangedOpen = showUnchanged || searching;

  const openGroups = groups.filter(
    (group) => group !== unchanged || unchangedOpen,
  );

  const foundMissing = searchRosterItems(missing, search);

  const listed = openGroups.flatMap((group) => group.students);

  // New students keep coming in at the top while a video is read
  const selection = useStudentSelection(listed.map(idOf), !readingVideo);

  const selected = listed[selection.index];

  const selectedGroup = openGroups.find((group) =>
    group.students.includes(selected),
  );

  // The page is at the same student when the screenshot is closed
  useEffect(() => {
    if (viewed && listed.some((scanned) => idOf(scanned) === viewed)) {
      selection.moveTo(viewed);
    }
  }, [
    viewed,
  ]);

  function handleConfirm(id: string) {
    const next = nextToCheck(scannedStudents, id);

    onConfirm([
      id,
    ]);

    if (next) {
      selection.moveTo(next);
    } else if (!selection.wide) {
      selection.select(null);
    }
  }

  function handleRemove(id: string) {
    selection.select(selection.wide ? selection.neighbor : null);
    onRemove(id);
  }

  return (
    <RosterWorkspace
      selection={selection}
      scrollKey={selection.current}
      title={
        selected?.item
          ? studentShortName(selected.item.student)
          : t("tools.roster.scan.check.unknown")
      }
      position={
        selectedGroup
          ? t(`tools.roster.scan.position.${selectedGroup.key}`, {
              position: selectedGroup.students.indexOf(selected) + 1,
              total: selectedGroup.students.length,
            })
          : ""
      }
      panel={
        selected && (
          <ScannedStudentPanel
            key={idOf(selected)}
            scanned={selected}
            gameServer={gameServer}
            students={students}
            modal={!selection.wide}
            label={label}
            onSelectStudent={(student) =>
              onSelectStudent(idOf(selected), student.id)
            }
            onEdit={(changes) => onEdit(idOf(selected), changes)}
            onView={() => onView(idOf(selected))}
          />
        )
      }
      footer={
        selected && (
          <ScannedStudentActions
            scanned={selected}
            hasMoreToCheck={
              nextToCheck(scannedStudents, idOf(selected)) !== null
            }
            onConfirm={() => handleConfirm(idOf(selected))}
            onView={() => onView(idOf(selected))}
            onRemove={() => handleRemove(idOf(selected))}
          />
        )
      }
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-48 flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t("tools.roster.panel.search", {
              count: scannedStudents.length,
            })}
          />
        </div>

        <ShowBuildsSwitch checked={showBuilds} onChange={setShowBuilds} />
      </div>

      {groups.length === 0 && foundMissing.length === 0 && (
        <EmptyNotice>{t("common.noResults")}</EmptyNotice>
      )}

      <div className="flex flex-col gap-6">
        {!searching && (
          <MissingStudents
            items={missing}
            open={showMissing}
            showBuilds={showBuilds}
            onToggle={() => setShowMissing(!showMissing)}
          />
        )}

        {openGroups.map((group) => (
          <GroupSection
            key={group.key}
            group={group}
            selected={selection.highlighted}
            showBuilds={showBuilds}
            onSelect={selection.select}
            onConfirm={onConfirm}
          />
        ))}

        {unchanged && !searching && (
          <GroupToggle
            open={showUnchanged}
            onToggle={() => setShowUnchanged(!showUnchanged)}
          >
            {showUnchanged
              ? t("tools.roster.scan.results.hideUnchanged")
              : t("tools.roster.scan.groups.unchanged", {
                  count: unchanged.students.length,
                })}
          </GroupToggle>
        )}

        {searching && (
          <MissingStudents items={foundMissing} open showBuilds={showBuilds} />
        )}
      </div>
    </RosterWorkspace>
  );
}
