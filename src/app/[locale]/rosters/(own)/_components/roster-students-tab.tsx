"use client";

import { ArrowDownUpIcon, PlusIcon, ScanTextIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { toast } from "sonner";
import { RosterReorder } from "@/app/[locale]/rosters/(own)/_components/roster-reorder";
import {
  RosterStudentActions,
  RosterStudentPanel,
} from "@/app/[locale]/rosters/(own)/_components/roster-student-panel";
import { RosterTileGrid } from "@/app/[locale]/rosters/(own)/_components/roster-tile-grid";
import { RosterWorkspace } from "@/app/[locale]/rosters/(own)/_components/roster-workspace";
import {
  ShowBuildsSwitch,
  useShowBuilds,
} from "@/app/[locale]/rosters/(own)/_components/show-builds-switch";
import {
  createRosterItem,
  type RosterItem,
  searchRosterItems,
  studentShortName,
} from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import { useStudentSelection } from "@/app/[locale]/rosters/(own)/_lib/use-student-selection";
import { EmptyNotice, EmptyState } from "@/components/common/empty-state";
import { SearchBar } from "@/components/common/list-controls";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import { useStudents } from "@/hooks/use-students";
import { Link } from "@/i18n/navigation";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { ROSTER_EXCLUDED_DEV_NAME } from "@/lib/student-utils";
import type { GameServer } from "@/lib/types";
import type { Id } from "~convex/dataModel";

type RosterStudentsTabProps = {
  rosterId: Id<"roster">;
  items: RosterItem[];
  gameServer: GameServer;
  onUpdate: (update: (items: RosterItem[]) => RosterItem[]) => void;
};

type AddStudentPickerProps = {
  items: RosterItem[];
  onAdd: (student: LayoutStudent) => void;
  children: ReactNode;
};

function insertAt(items: RosterItem[], item: RosterItem, index: number) {
  return [
    ...items.slice(0, index),
    item,
    ...items.slice(index),
  ];
}

function hasStudent(items: RosterItem[], studentId: string) {
  return items.some(({ student }) => student.id === studentId);
}

function AddStudentPicker({ items, onAdd, children }: AddStudentPickerProps) {
  const { students } = useStudents();

  const addable = useMemo(() => {
    const added = new Set(items.map(({ student }) => student.id));

    return students.filter(
      ({ id, devName }) =>
        devName !== ROSTER_EXCLUDED_DEV_NAME && !added.has(id),
    );
  }, [
    students,
    items,
  ]);

  return (
    <StudentPicker
      students={addable}
      onStudentSelected={onAdd}
      className="w-[min(20rem,calc(100vw-2rem))]"
    >
      {children}
    </StudentPicker>
  );
}

export function RosterStudentsTab({
  rosterId,
  items,
  gameServer,
  onUpdate,
}: RosterStudentsTabProps) {
  const t = useTranslations();

  const [showBuilds, setShowBuilds] = useShowBuilds();

  const [search, setSearch] = useState("");
  const [reordering, setReordering] = useState(false);

  const listed = useMemo(
    () => searchRosterItems(items, search),
    [
      items,
      search,
    ],
  );

  const entries = useMemo(
    () =>
      listed.map((item) => ({
        id: item.student.id,
        item,
      })),
    [
      listed,
    ],
  );

  const selection = useStudentSelection(entries.map(({ id }) => id));

  const selected = listed[selection.index];

  function handleSearch(query: string) {
    setSearch(query);

    // Stays on the match once the search is cleared
    const matches = searchRosterItems(items, query);

    if (
      selection.wide &&
      query.trim() !== "" &&
      matches.length > 0 &&
      !(selection.current && hasStudent(matches, selection.current))
    ) {
      selection.select(matches[0].student.id);
    }
  }

  function handleAdd(student: LayoutStudent) {
    onUpdate((current) =>
      hasStudent(current, student.id)
        ? current
        : [
            ...current,
            createRosterItem(student),
          ],
    );

    setSearch("");
    selection.select(student.id);
  }

  function handleRemove(item: RosterItem) {
    const studentId = item.student.id;
    const index = items.indexOf(item);

    onUpdate((current) =>
      current.filter(({ student }) => student.id !== studentId),
    );

    // The next student only takes over next to the list, not in the sheet
    selection.select(selection.wide ? selection.neighbor : null);

    toast(
      t("tools.roster.editor.removed", {
        name: studentShortName(item.student),
      }),
      {
        // The usual corner has the save button
        position: "top-center",
        action: {
          label: t("tools.roster.editor.undoRemove"),
          onClick: () =>
            onUpdate((current) =>
              hasStudent(current, studentId)
                ? current
                : insertAt(current, item, index),
            ),
        },
      },
    );
  }

  function handleEdit(studentId: string, changes: Partial<RosterItem>) {
    onUpdate((current) =>
      current.map((item) =>
        item.student.id === studentId
          ? {
              ...item,
              ...changes,
            }
          : item,
      ),
    );
  }

  const scanLink = (
    <Link href={`/rosters/edit/${rosterId}/scan`}>
      <ScanTextIcon />
      {t("tools.roster.editor.scanStudents")}
    </Link>
  );

  if (items.length === 0) {
    return (
      <EmptyState
        title={t("tools.roster.editor.empty.title")}
        description={t("tools.roster.editor.empty.description")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>{scanLink}</Button>

            <AddStudentPicker items={items} onAdd={handleAdd}>
              <Button variant="outline">
                <PlusIcon />
                {t("tools.roster.editor.addStudent")}
              </Button>
            </AddStudentPicker>
          </div>
        }
      />
    );
  }

  if (reordering) {
    return (
      <RosterReorder
        items={items}
        onReorder={(reordered) => onUpdate(() => reordered)}
        onDone={() => setReordering(false)}
      />
    );
  }

  return (
    <RosterWorkspace
      selection={selection}
      title={selected ? studentShortName(selected.student) : ""}
      position={t("tools.roster.panel.position", {
        position: selection.index + 1,
        total: listed.length,
      })}
      panel={
        selected && (
          <RosterStudentPanel
            key={selected.student.id}
            item={selected}
            gameServer={gameServer}
            onEdit={(changes) => handleEdit(selected.student.id, changes)}
          />
        )
      }
      footer={
        selected && (
          <RosterStudentActions
            item={selected}
            gameServer={gameServer}
            onEdit={(changes) => handleEdit(selected.student.id, changes)}
            onRemove={() => handleRemove(selected)}
          />
        )
      }
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex-1 max-sm:basis-full sm:min-w-56">
          <SearchBar
            value={search}
            onChange={handleSearch}
            placeholder={t("tools.roster.panel.search", {
              count: items.length,
            })}
          />
        </div>

        <div className="flex gap-2 max-sm:w-full max-sm:gap-1.5 max-sm:*:flex-1 max-sm:*:gap-1.5 max-sm:*:px-2!">
          <Button variant="outline" onClick={() => setReordering(true)}>
            <ArrowDownUpIcon />
            {t("tools.roster.editor.reorderStudents.trigger")}
          </Button>

          <Button variant="outline" asChild>
            {scanLink}
          </Button>

          <AddStudentPicker items={items} onAdd={handleAdd}>
            <Button variant="outline">
              <PlusIcon />
              {t("tools.roster.editor.addStudent")}
            </Button>
          </AddStudentPicker>
        </div>

        <ShowBuildsSwitch checked={showBuilds} onChange={setShowBuilds} />
      </div>

      {entries.length === 0 ? (
        <EmptyNotice>{t("common.noResults")}</EmptyNotice>
      ) : (
        <RosterTileGrid
          entries={entries}
          selected={selection.highlighted}
          showBuilds={showBuilds}
          onSelect={selection.select}
        />
      )}
    </RosterWorkspace>
  );
}
