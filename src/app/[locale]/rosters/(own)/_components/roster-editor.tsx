"use client";

import { useMutation } from "convex/react";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  ListOrderedIcon,
  SaveIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { RosterItem } from "@/app/[locale]/rosters/(own)/_components/roster-item-editor";
import { RosterItemsGrid } from "@/app/[locale]/rosters/(own)/_components/roster-items-grid";
import { SearchBar } from "@/components/common/list-controls";
import { MarkdownTips } from "@/components/common/markdown-tips";
import { MessageBox } from "@/components/common/message-box";
import { SaveStatus } from "@/components/common/save-status";
import { StudentPicker } from "@/components/common/student-picker";
import { ExportJustinRosterDialog } from "@/components/dialogs/export-justin-roster-dialog";
import { ImportJustinRosterDialog } from "@/components/dialogs/import-justin-roster-dialog";
import { ReorderRosterDialog } from "@/components/dialogs/reorder-roster-dialog";
import { SaveDialog } from "@/components/dialogs/save-dialog";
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
import { Separator } from "@/components/ui/separator";
import { useSidebar } from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import { useDirtyStateTracker } from "@/hooks/use-dirty-state-tracker";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { useStudents } from "@/hooks/use-students";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import { useQueryWithStatus } from "@/lib/convex";
import type { LayoutStudent } from "@/lib/data/layout-students";
import {
  FRIEND_CODE_LENGTH,
  isValidFriendCode,
  sanitizeFriendCodeInput,
} from "@/lib/friend-code";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import {
  GAME_SERVER_NAMES,
  GAME_SERVERS,
  type GameServer,
  type StarLevel,
} from "@/lib/types";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

export type RosterEditorProps = {
  rosterId: Id<"roster">;
};

function createRosterItem(
  student: LayoutStudent,
  savedItem?: Doc<"roster">["students"][number],
): RosterItem {
  return {
    student,
    starLevel: savedItem?.starLevel ?? (student.rarity as StarLevel),
    ueLevel: savedItem?.ueLevel ?? null,
    level: savedItem?.level ?? 1,
    relationshipRank: savedItem?.relationshipRank ?? 1,
    ex: savedItem?.ex ?? 1,
    basic: savedItem?.basic ?? 1,
    enhanced: savedItem?.enhanced ?? 1,
    sub: savedItem?.sub ?? 1,
    equipmentSlot1: savedItem?.equipmentSlot1 ?? 0,
    equipmentSlot2: savedItem?.equipmentSlot2 ?? 0,
    equipmentSlot3: savedItem?.equipmentSlot3 ?? 0,
    equipmentSlot4: savedItem?.equipmentSlot4 ?? 0,
    attackLevel: savedItem?.attackLevel ?? 0,
    hpLevel: savedItem?.hpLevel ?? 0,
    healLevel: savedItem?.healLevel ?? 0,
    featuredBorrowSlot: savedItem?.featuredBorrowSlot ?? null,
  };
}

function compareRosterItem(a: RosterItem, b: RosterItem): boolean {
  return (
    a.student.id === b.student.id &&
    a.starLevel === b.starLevel &&
    (a.ueLevel ?? null) === (b.ueLevel ?? null) &&
    a.level === b.level &&
    a.relationshipRank === b.relationshipRank &&
    a.ex === b.ex &&
    a.basic === b.basic &&
    a.enhanced === b.enhanced &&
    a.sub === b.sub &&
    a.equipmentSlot1 === b.equipmentSlot1 &&
    a.equipmentSlot2 === b.equipmentSlot2 &&
    a.equipmentSlot3 === b.equipmentSlot3 &&
    a.equipmentSlot4 === b.equipmentSlot4 &&
    a.attackLevel === b.attackLevel &&
    a.hpLevel === b.hpLevel &&
    a.healLevel === b.healLevel &&
    (a.featuredBorrowSlot ?? null) === (b.featuredBorrowSlot ?? null)
  );
}

function compareStudentRep(
  a: LayoutStudent | null,
  b: LayoutStudent | null,
): boolean {
  return (a?.id ?? null) === (b?.id ?? null);
}

function compareRosterItems(a: RosterItem[], b: RosterItem[]): boolean {
  if (a.length !== b.length) {
    return false;
  }

  for (let i = 0; i < a.length; i++) {
    if (!compareRosterItem(a[i], b[i])) {
      return false;
    }
  }

  return true;
}

type RosterEditorDetailsProps = {
  name: string;
  setName: (value: string) => void;
  introduction: string;
  setIntroduction: (value: string) => void;
  visibility: "private" | "public";
  setVisibility: (value: "private" | "public") => void;
  accountLevel: number;
  setAccountLevel: (value: number) => void;
  studentRep: LayoutStudent | null;
  setStudentRep: (value: LayoutStudent | null) => void;
  gameServer: GameServer;
  setGameServer: (value: GameServer) => void;
  friendCode: string;
  setFriendCode: (value: string) => void;
  publicRosterPath: string | null;
  canCopyShareLink: boolean;
  copiedShareLink: boolean;
  onCopyShareLink: () => void;
  students: LayoutStudent[];
  rosterItems: RosterItem[];
  onImportFromJustin: (items: RosterItem[]) => void;
};

const RosterEditorDetails = memo(function RosterEditorDetails({
  name,
  setName,
  introduction,
  setIntroduction,
  visibility,
  setVisibility,
  accountLevel,
  setAccountLevel,
  studentRep,
  setStudentRep,
  gameServer,
  setGameServer,
  friendCode,
  setFriendCode,
  publicRosterPath,
  canCopyShareLink,
  copiedShareLink,
  onCopyShareLink,
  students,
  rosterItems,
  onImportFromJustin,
}: RosterEditorDetailsProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">{t("tools.roster.editor.title")}</h2>

      <div className="flex flex-col gap-2">
        <Label htmlFor="name">
          {t("common.inGameNickname")}{" "}
          <small className="text-muted-foreground text-xs">
            {t("common.optional")}
          </small>
        </Label>

        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Joe"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="introduction">
          {t("common.introduction")}
          <small className="text-muted-foreground text-xs">
            {t("common.optionalSupportsMarkdown")}
          </small>
        </Label>

        <Textarea
          id="introduction"
          value={introduction}
          onChange={(e) => setIntroduction(e.target.value)}
          placeholder="Hello."
          className="resize-none min-h-24"
        />

        <MarkdownTips />
      </div>

      <div className="flex gap-2 items-center">
        <Label className="shrink-0">{t("common.visibility")}</Label>

        <Select
          value={visibility}
          onValueChange={(val) => setVisibility(val as "public" | "private")}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="private">{t("common.private")}</SelectItem>
            <SelectItem value="public">{t("common.public")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="accountLevel">{t("common.accountLevel")}</Label>

        <Input
          id="accountLevel"
          type="number"
          min={1}
          max={90}
          value={accountLevel}
          onChange={(e) => setAccountLevel(Number(e.target.value))}
          placeholder="1"
        />
      </div>

      <div className="flex gap-2">
        <Label className="shrink-0" htmlFor="studentRep">
          {t("common.studentRep")}
        </Label>

        <div>
          <StudentPicker
            onStudentSelected={(student) => setStudentRep(student)}
            className="w-[200px] md:w-[350px]"
          >
            <Button variant="outline">
              {studentRep ? studentRep.name : t("common.selectStudent")}
              <ChevronDownIcon />
            </Button>
          </StudentPicker>
        </div>

        {studentRep && (
          <Button variant="outline" onClick={() => setStudentRep(null)}>
            <XIcon />
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="gameServer">{t("common.gameServer")}</Label>

        <Select
          value={gameServer}
          onValueChange={(val) => setGameServer(val as GameServer)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {GAME_SERVERS.map((server) => (
              <SelectItem key={server} value={server}>
                {GAME_SERVER_NAMES[server]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="friendCode">{t("common.friendCode")}</Label>

        <Input
          id="friendCode"
          value={friendCode}
          onChange={(e) =>
            setFriendCode(sanitizeFriendCodeInput(e.target.value))
          }
          placeholder="ABCDEFGH"
          maxLength={FRIEND_CODE_LENGTH}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
        />

        <p className="text-muted-foreground text-xs">
          {t("tools.roster.friendCodeRequirements")}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={!publicRosterPath}
          onClick={() => {
            if (publicRosterPath) {
              window.open(publicRosterPath, "_blank", "noopener,noreferrer");
            }
          }}
        >
          <ExternalLinkIcon />
          {t("tools.roster.editor.openPublicPage")}
        </Button>

        <Button
          variant="outline"
          disabled={!canCopyShareLink}
          onClick={onCopyShareLink}
        >
          {copiedShareLink ? <CheckIcon /> : <CopyIcon />}
          {copiedShareLink
            ? t("tools.roster.editor.shareLinkCopied")
            : t("tools.roster.editor.copyShareLink")}
        </Button>

        <ImportJustinRosterDialog
          students={students}
          onImport={onImportFromJustin}
        >
          <Button variant="outline">
            <UploadIcon />
            {t("tools.roster.editor.importJustinPlanner.trigger")}
          </Button>
        </ImportJustinRosterDialog>

        <ExportJustinRosterDialog rosterItems={rosterItems}>
          <Button variant="outline">
            <DownloadIcon />
            {t("tools.roster.editor.exportJustinPlanner.trigger")}
          </Button>
        </ExportJustinRosterDialog>
      </div>
    </div>
  );
});

type RosterStudentsPanelProps = {
  rosterItems: RosterItem[];
  gameServer: GameServer;
  addableStudents: LayoutStudent[];
  addStudent: (student: LayoutStudent) => void;
  updateRosterItem: (
    studentId: string,
    updatedItem: Partial<RosterItem>,
  ) => void;
  removeStudent: (studentId: string) => void;
  reorderRosterItems: (items: RosterItem[]) => void;
};

const RosterStudentsPanel = memo(function RosterStudentsPanel({
  rosterItems,
  gameServer,
  addableStudents,
  addStudent,
  updateRosterItem,
  removeStudent,
  reorderRosterItems,
}: RosterStudentsPanelProps) {
  const t = useTranslations();
  const [searchQuery, setSearchQuery] = useState("");
  const isSearching = searchQuery.trim().length > 0;

  const filteredRosterItems = useMemo(() => {
    const trimmed = searchQuery.trim();

    if (!trimmed) {
      return rosterItems;
    }

    const { ordered } = orderStudentsByFuzzyNameQuery(
      rosterItems.map((item) => item.student),
      trimmed,
    );
    const itemByStudentId = new Map(
      rosterItems.map((item) => [
        item.student.id,
        item,
      ]),
    );

    return ordered
      .map((student) => itemByStudentId.get(student.id))
      .filter((item): item is RosterItem => item !== undefined);
  }, [
    rosterItems,
    searchQuery,
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-lg font-bold">{t("tools.roster.title")}</h2>

        <div className="flex flex-wrap items-center gap-2">
          {rosterItems.length > 0 && (
            <ReorderRosterDialog
              rosterItems={rosterItems}
              onReorder={reorderRosterItems}
            >
              <Button variant="outline">
                <ListOrderedIcon />
                {t("tools.roster.editor.reorderStudents.trigger")}
              </Button>
            </ReorderRosterDialog>
          )}

          <StudentPicker
            students={addableStudents}
            onStudentSelected={addStudent}
            className="w-[200px] md:w-[250px]"
          >
            <Button
              variant="outline"
              className="w-[200px] md:w-[250px] justify-between"
            >
              {t("tools.roster.editor.addStudent")}
              <ChevronsUpDownIcon />
            </Button>
          </StudentPicker>
        </div>
      </div>

      {rosterItems.length === 0 ? (
        <MessageBox>{t("tools.roster.editor.emptyState")}</MessageBox>
      ) : (
        <>
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={t("tools.roster.view.searchByName")}
          />

          {!isSearching && (
            <p className="text-sm text-muted-foreground">
              {t("tools.roster.editor.reorderHint")}
            </p>
          )}

          {filteredRosterItems.length === 0 ? (
            <MessageBox>{t("common.noResults")}</MessageBox>
          ) : (
            <RosterItemsGrid
              items={filteredRosterItems}
              gameServer={gameServer}
              updateRosterItem={updateRosterItem}
              onRemove={removeStudent}
              onReorder={reorderRosterItems}
              reorderEnabled={!isSearching}
            />
          )}
        </>
      )}
    </div>
  );
});

export function RosterEditor({ rosterId }: RosterEditorProps) {
  const t = useTranslations();
  const { students } = useStudents();
  const { state: sidebarState, isMobile } = useSidebar();

  const { hasUnsavedChanges, useSaveableState, markAsSaved } =
    useDirtyStateTracker();

  const query = useQueryWithStatus(api.roster.getOwnById, {
    id: rosterId,
  });

  const [isSaving, setIsSaving] = useState(false);

  const navigationGuard = useNavigationGuard({
    enabled: hasUnsavedChanges && !isSaving,
  });

  const [name, setName, setNameUnchecked] = useSaveableState("");
  const [introduction, setIntroduction, setIntroductionUnchecked] =
    useSaveableState("");
  const [visibility, setVisibility, setVisibilityUnchecked] = useSaveableState<
    "private" | "public"
  >("private");
  const [accountLevel, setAccountLevel, setAccountLevelUnchecked] =
    useSaveableState<number>(1);
  const [studentRep, setStudentRep, setStudentRepUnchecked] =
    useSaveableState<LayoutStudent | null>(null, compareStudentRep);
  const [gameServer, setGameServer, setGameServerUnchecked] =
    useSaveableState<GameServer>("JP");
  const [friendCode, setFriendCode, setFriendCodeUnchecked] =
    useSaveableState("");
  const [rosterItems, setRosterItems, setRosterItemsUnchecked] =
    useSaveableState<RosterItem[]>([], compareRosterItems);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const hydratedRosterIdRef = useRef<Id<"roster"> | null>(null);

  const friendCodeValid = isValidFriendCode(friendCode);

  const publicRosterPath = useMemo(() => {
    if (!friendCodeValid) {
      return null;
    }

    return `/rosters/${gameServer}/${friendCode}`;
  }, [
    gameServer,
    friendCode,
    friendCodeValid,
  ]);

  const canCopyShareLink = publicRosterPath !== null && visibility === "public";

  const updateRosterItem = useCallback(
    (studentId: string, updatedItem: Partial<RosterItem>) => {
      setRosterItems((items) =>
        items.map((item) =>
          item.student.id === studentId
            ? {
                ...item,
                ...updatedItem,
              }
            : item,
        ),
      );
    },
    [
      setRosterItems,
    ],
  );

  const addStudent = useCallback(
    (student: LayoutStudent) => {
      setRosterItems((items) => {
        if (items.some((item) => item.student.id === student.id)) {
          return items;
        }

        return [
          ...items,
          createRosterItem(student),
        ];
      });
    },
    [
      setRosterItems,
    ],
  );

  const removeStudent = useCallback(
    (studentId: string) => {
      setRosterItems((items) =>
        items.filter((item) => item.student.id !== studentId),
      );
    },
    [
      setRosterItems,
    ],
  );

  const reorderRosterItems = useCallback(
    (items: RosterItem[]) => {
      setRosterItems(items);
    },
    [
      setRosterItems,
    ],
  );

  const onImportFromJustin = useCallback(
    (items: RosterItem[]) => {
      setRosterItems(items);
    },
    [
      setRosterItems,
    ],
  );

  const addableStudents = useMemo(() => {
    const rosterStudentIds = new Set(
      rosterItems.map((item) => item.student.id),
    );

    return students.filter(
      (student) =>
        student.devName !== "CH0258_02" && !rosterStudentIds.has(student.id),
    );
  }, [
    students,
    rosterItems,
  ]);

  useEffect(() => {
    if (query.status !== "success" || !query.data) {
      return;
    }

    if (query.data._id !== rosterId) {
      return;
    }

    if (hydratedRosterIdRef.current === rosterId) {
      return;
    }

    setNameUnchecked(query.data.name ?? "");
    setIntroductionUnchecked(query.data.introduction ?? "");
    setVisibilityUnchecked(query.data.visibility);
    setAccountLevelUnchecked(query.data.accountLevel);
    setGameServerUnchecked(query.data.gameServer);
    setFriendCodeUnchecked(query.data.friendCode);

    if (query.data.studentRepId) {
      const rep =
        students.find((s) => s.id === query.data.studentRepId) ?? null;
      setStudentRepUnchecked(rep);
    } else {
      setStudentRepUnchecked(null);
    }

    setRosterItemsUnchecked(
      query.data.students
        .map((item) => {
          const student = students.find((s) => s.id === item.studentId);

          if (!student || student.devName === "CH0258_02") {
            return null;
          }

          return createRosterItem(student, item);
        })
        .filter((item): item is RosterItem => item !== null),
    );

    hydratedRosterIdRef.current = rosterId;
  }, [
    rosterId,
    query.status,
  ]);

  const syncSavedBaseline = useCallback(() => {
    setNameUnchecked(name);
    setIntroductionUnchecked(introduction);
    setVisibilityUnchecked(visibility);
    setAccountLevelUnchecked(accountLevel);
    setStudentRepUnchecked(studentRep);
    setGameServerUnchecked(gameServer);
    setFriendCodeUnchecked(friendCode);
    setRosterItemsUnchecked(rosterItems);
  }, [
    name,
    introduction,
    visibility,
    accountLevel,
    studentRep,
    gameServer,
    friendCode,
    rosterItems,
    setNameUnchecked,
    setIntroductionUnchecked,
    setVisibilityUnchecked,
    setAccountLevelUnchecked,
    setStudentRepUnchecked,
    setGameServerUnchecked,
    setFriendCodeUnchecked,
    setRosterItemsUnchecked,
  ]);

  const updateMutation = useMutation(api.roster.update);

  const handleCopyShareLink = useCallback(async () => {
    if (!canCopyShareLink || !publicRosterPath || copiedShareLink) {
      return;
    }

    try {
      const url = new URL(publicRosterPath, window.location.origin).toString();
      await navigator.clipboard.writeText(url);
      setCopiedShareLink(true);
      track("roster_link_copied", {
        source: "editor",
      });
      toast.success(t("tools.roster.editor.toasts.shareLinkCopied"));

      setTimeout(() => {
        setCopiedShareLink(false);
      }, 3000);
    } catch (err) {
      console.error(err);
      toast.error(t("tools.roster.editor.toasts.shareLinkCopyFailed"));
    }
  }, [
    canCopyShareLink,
    publicRosterPath,
    copiedShareLink,
    t,
  ]);

  async function handleWantsToUpdate() {
    if (isSaving || !friendCodeValid) {
      return;
    }

    setIsSaving(true);

    const studentRepId = studentRep ? studentRep.id : undefined;

    const studentsToSave = rosterItems.map((item) => ({
      studentId: item.student.id,
      starLevel: item.starLevel,
      ueLevel: item.ueLevel ?? undefined,
      level: item.level,
      relationshipRank: item.relationshipRank,
      ex: item.ex,
      basic: item.basic,
      enhanced: item.enhanced,
      sub: item.sub,
      equipmentSlot1: item.equipmentSlot1,
      equipmentSlot2: item.equipmentSlot2,
      equipmentSlot3: item.equipmentSlot3,
      equipmentSlot4: item.equipmentSlot4,
      attackLevel: item.attackLevel,
      hpLevel: item.hpLevel,
      healLevel: item.healLevel,
      featuredBorrowSlot: item.featuredBorrowSlot ?? undefined,
    }));

    try {
      const previousRoster = query.data
        ? {
            gameServer: query.data.gameServer,
            friendCode: query.data.friendCode,
          }
        : undefined;

      await updateMutation({
        id: rosterId,
        name,
        introduction,
        visibility,
        accountLevel,
        studentRepId,
        gameServer,
        friendCode,
        students: studentsToSave,
      });

      await revalidateRosterPublicCache(gameServer, friendCode, previousRoster);

      syncSavedBaseline();
      markAsSaved();

      if (navigationGuard.active) {
        navigationGuard.accept();
      }

      track("roster_saved", {
        is_new: false,
        visibility,
        game_server: gameServer,
        student_count: studentsToSave.length,
        featured_count: studentsToSave.filter(
          (student) => student.featuredBorrowSlot !== undefined,
        ).length,
        has_representative: !!studentRepId,
      });

      toast.success(t("tools.roster.editor.toasts.success"));
    } catch (err) {
      console.error("Failed to update roster", err);
      toast.error(t("tools.roster.editor.toasts.fail"));
    } finally {
      setIsSaving(false);
    }
  }

  if (query.status === "pending") {
    return <MessageBox>{t("common.loading")}</MessageBox>;
  }

  if (query.status === "error" || !query.data) {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t("tools.roster.editor.failedToLoad")}
      </MessageBox>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <RosterEditorDetails
        name={name}
        setName={setName}
        introduction={introduction}
        setIntroduction={setIntroduction}
        visibility={visibility}
        setVisibility={setVisibility}
        accountLevel={accountLevel}
        setAccountLevel={setAccountLevel}
        studentRep={studentRep}
        setStudentRep={setStudentRep}
        gameServer={gameServer}
        setGameServer={setGameServer}
        friendCode={friendCode}
        setFriendCode={setFriendCode}
        publicRosterPath={publicRosterPath}
        canCopyShareLink={canCopyShareLink}
        copiedShareLink={copiedShareLink}
        onCopyShareLink={handleCopyShareLink}
        students={students}
        rosterItems={rosterItems}
        onImportFromJustin={onImportFromJustin}
      />

      <Separator />

      <RosterStudentsPanel
        rosterItems={rosterItems}
        gameServer={gameServer}
        addableStudents={addableStudents}
        addStudent={addStudent}
        updateRosterItem={updateRosterItem}
        removeStudent={removeStudent}
        reorderRosterItems={reorderRosterItems}
      />

      <div
        className="pointer-events-none fixed bottom-0 left-0 right-0 z-50 flex justify-center bg-gradient-to-t from-black/70 to-transparent p-4 pt-8 transition-[left] duration-200 ease-linear"
        style={
          isMobile
            ? undefined
            : {
                left:
                  sidebarState === "collapsed"
                    ? "var(--sidebar-width-icon)"
                    : "var(--sidebar-width)",
              }
        }
      >
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          <SaveStatus isDirty={hasUnsavedChanges} isSaving={isSaving} />
          <Button
            onClick={handleWantsToUpdate}
            disabled={isSaving || !friendCodeValid}
          >
            <SaveIcon />
            {isSaving ? t("common.saving") : t("common.saveChanges")}
          </Button>
        </div>
      </div>

      <SaveDialog
        open={navigationGuard.active}
        closeOnSave={false}
        title={t("tools.roster.editor.saveDialog.title")}
        description={t("tools.roster.editor.saveDialog.description")}
        onYes={handleWantsToUpdate}
        onNo={navigationGuard.accept}
        onCancel={navigationGuard.reject}
      />
    </div>
  );
}
