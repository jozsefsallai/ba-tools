"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import { useMutation } from "convex/react";
import { LoaderCircleIcon, SaveIcon, Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  type RosterItem,
  toSavedRosterStudents,
  unknownSavedStudents,
} from "@/app/[locale]/rosters/_lib/roster-items";
import { RosterAssistantsTab } from "@/app/[locale]/rosters/(own)/_components/roster-assistants-tab";
import { RosterBottomBar } from "@/app/[locale]/rosters/(own)/_components/roster-bottom-bar";
import { RosterEditorHeader } from "@/app/[locale]/rosters/(own)/_components/roster-editor-header";
import { RosterProfileForm } from "@/app/[locale]/rosters/(own)/_components/roster-profile-form";
import { RosterStudentsTab } from "@/app/[locale]/rosters/(own)/_components/roster-students-tab";
import { RosterTransferTab } from "@/app/[locale]/rosters/(own)/_components/roster-transfer-tab";
import {
  countChangedStudents,
  hasSameItems,
  hasSameProfile,
  type RosterDraft,
  type RosterProfile,
  toRosterDraft,
} from "@/app/[locale]/rosters/(own)/_lib/roster-draft";
import { MessageBox } from "@/components/common/message-box";
import { PanelTab, PanelTabList } from "@/components/common/panel-tabs";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { SaveDialog } from "@/components/dialogs/save-dialog";
import { Button } from "@/components/ui/button";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { useStudents } from "@/hooks/use-students";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import { useQueryWithStatus } from "@/lib/convex";
import { isValidFriendCode } from "@/lib/friend-code";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

const TABS = [
  "students",
  "assistants",
  "profile",
  "transfer",
] as const;

type RosterTab = (typeof TABS)[number];

type RosterEditorProps = {
  rosterId: Id<"roster">;
  plannerStudentIds: Promise<number[] | null>;
};

type RosterEditorFormProps = Pick<RosterEditorProps, "plannerStudentIds"> & {
  roster: Doc<"roster">;
};

export function RosterEditor({
  rosterId,
  plannerStudentIds,
}: RosterEditorProps) {
  const t = useTranslations();

  const query = useQueryWithStatus(api.roster.getOwnById, {
    id: rosterId,
  });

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
    <RosterEditorForm
      key={rosterId}
      roster={query.data}
      plannerStudentIds={plannerStudentIds}
    />
  );
}

function RosterEditorForm({
  roster,
  plannerStudentIds,
}: RosterEditorFormProps) {
  const t = useTranslations();

  const { students, studentMap } = useStudents();

  const updateRoster = useMutation(api.roster.update);

  const [saved, setSaved] = useState(() => toRosterDraft(roster, students));
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<RosterTab>("students");

  const friendCodeRef = useRef<HTMLInputElement>(null);

  const changedStudents = useMemo(
    () => countChangedStudents(draft.items, saved.items),
    [
      draft.items,
      saved.items,
    ],
  );

  const profileChanged = !hasSameProfile(draft, saved);

  const hasChanges = profileChanged || !hasSameItems(draft.items, saved.items);

  const friendCodeValid = isValidFriendCode(draft.friendCode);

  const navigationGuard = useNavigationGuard({
    enabled: hasChanges && !saving,
  });

  const updateItems = useCallback(
    (update: (items: RosterItem[]) => RosterItem[]) =>
      setDraft((current) => ({
        ...current,
        items: update(current.items),
      })),
    [],
  );

  function updateProfile(changes: Partial<RosterProfile>) {
    setDraft((current) => ({
      ...current,
      ...changes,
    }));
  }

  function handleImport(items: RosterItem[]) {
    updateItems(() => items);
    setTab("students");
  }

  function showInvalidFriendCode() {
    navigationGuard.reject();
    setTab("profile");
    toast.error(t("tools.roster.editor.toasts.invalidFriendCode"));

    // The profile may only be shown after this
    setTimeout(() => friendCodeRef.current?.focus(), 0);
  }

  async function save(saving: RosterDraft) {
    const { items, studentRep, ...profile } = saving;

    const studentsToSave = [
      ...toSavedRosterStudents(items),
      ...unknownSavedStudents(roster.students, studentMap),
    ];

    await updateRoster({
      ...profile,
      id: roster._id,
      studentRepId: studentRep?.id,
      students: studentsToSave,
    });

    await revalidateRosterPublicCache(profile.gameServer, profile.friendCode, {
      gameServer: roster.gameServer,
      friendCode: roster.friendCode,
    });

    // Edits made in the meantime stay unsaved
    setSaved(saving);

    track("roster_saved", {
      is_new: false,
      visibility: profile.visibility,
      game_server: profile.gameServer,
      student_count: studentsToSave.length,
      featured_count: studentsToSave.filter(
        (student) => student.featuredBorrowSlot !== undefined,
      ).length,
      has_representative: Boolean(studentRep),
    });
  }

  async function handleSave() {
    if (saving) {
      return;
    }

    if (!friendCodeValid) {
      showInvalidFriendCode();

      return;
    }

    setSaving(true);

    try {
      await save(draft);

      if (navigationGuard.active) {
        navigationGuard.accept();
      }

      toast.success(t("tools.roster.editor.toasts.success"));
    } catch (error) {
      console.error("Failed to update roster", error);
      toast.error(t("tools.roster.editor.toasts.fail"));
    } finally {
      setSaving(false);
    }
  }

  function changesText() {
    if (!friendCodeValid) {
      return t("tools.roster.editor.changes.invalidFriendCode");
    }

    if (profileChanged || changedStudents === 0) {
      return t("common.saveStatus.dirty");
    }

    return t("tools.roster.editor.changes.students", {
      count: changedStudents,
    });
  }

  return (
    <>
      <TabsPrimitive.Root
        value={tab}
        onValueChange={(value) => setTab(value as RosterTab)}
        className="flex flex-col gap-5"
      >
        <RosterEditorHeader draft={draft} saved={saved} />

        <PanelTabList label={t("tools.roster.editor.title")}>
          {TABS.map((value) => (
            <PanelTab key={value} value={value}>
              {t(`tools.roster.editor.tabs.${value}`)}
            </PanelTab>
          ))}
        </PanelTabList>

        <TabsPrimitive.Content value="students" className="outline-none">
          <RosterStudentsTab
            rosterId={roster._id}
            items={draft.items}
            gameServer={draft.gameServer}
            onUpdate={updateItems}
          />
        </TabsPrimitive.Content>

        <TabsPrimitive.Content value="assistants" className="outline-none">
          <RosterAssistantsTab
            items={draft.items}
            onUpdate={updateItems}
            onShowStudents={() => setTab("students")}
          />
        </TabsPrimitive.Content>

        <TabsPrimitive.Content value="profile" className="outline-none">
          <RosterProfileForm
            draft={draft}
            friendCodeRef={friendCodeRef}
            onChange={updateProfile}
          />
        </TabsPrimitive.Content>

        <TabsPrimitive.Content value="transfer" className="outline-none">
          <RosterTransferTab
            items={draft.items}
            plannerStudentIds={plannerStudentIds}
            onImport={handleImport}
          />
        </TabsPrimitive.Content>
      </TabsPrimitive.Root>

      {(hasChanges || saving) && (
        <RosterBottomBar
          actions={
            <>
              <ConfirmDialog
                title={t("tools.roster.editor.discard.title")}
                description={t("tools.roster.editor.discard.description")}
                confirmText={t("tools.roster.editor.discard.button")}
                confirmVariant="destructive"
                onConfirm={() => setDraft(saved)}
              >
                <Button variant="ghost" disabled={saving}>
                  <Undo2Icon />
                  {t("tools.roster.editor.discard.button")}
                </Button>
              </ConfirmDialog>

              <Button disabled={saving} onClick={handleSave}>
                {saving ? (
                  <LoaderCircleIcon className="animate-spin" />
                ) : (
                  <SaveIcon />
                )}

                {saving ? t("common.saving") : t("common.saveChanges")}
              </Button>
            </>
          }
        >
          {changesText()}
        </RosterBottomBar>
      )}

      <SaveDialog
        open={navigationGuard.active}
        closeOnSave={false}
        title={t("tools.roster.editor.saveDialog.title")}
        description={t("tools.roster.editor.saveDialog.description")}
        onYes={handleSave}
        onNo={navigationGuard.accept}
        onCancel={navigationGuard.reject}
      />
    </>
  );
}
