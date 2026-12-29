"use client";

import { SignInButton } from "@clerk/nextjs";
import { CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { toast } from "sonner";
import {
  useCafeData,
  useCafeStudents,
  usePlaceableStudents,
  usePresentIds,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { StudentSlot } from "@/components/common/student-slot";
import {
  ShowCreatorField,
  VisibilityField,
} from "@/components/common/visibility-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { track } from "@/lib/analytics/posthog.client";
import { MAX_LAYOUT_STUDENTS } from "@/lib/cafe-planner/layout";
import type { LocalLayout } from "@/lib/cafe-planner/merge-layouts";
import type { LayoutContent } from "@/lib/cafe-planner/saved-layout";

type ShareDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saved: LocalLayout | undefined;
  signedIn: boolean;
  onChange: (
    changes: Partial<
      Pick<LayoutContent, "visibility" | "showCreator" | "characterIds">
    >,
  ) => void;
  onMoveToAccount: () => void;
};

type StudentsFieldProps = {
  characterIds: number[];
  onChange: (characterIds: number[]) => void;
};

type RoomSlotProps = StudentsFieldProps & {
  index: number;
};

type ShareSettingsProps = Pick<ShareDialogProps, "onChange"> & {
  saved: LocalLayout;
};

function RoomSlot({ characterIds, index, onChange }: RoomSlotProps) {
  const t = useTranslations();

  const studentsById = useCafeStudents();

  const others = useMemo(
    () => characterIds.filter((_, other) => other !== index),
    [
      characterIds,
      index,
    ],
  );

  const available = usePlaceableStudents(others);

  const current = characterIds.at(index);
  const student = current === undefined ? null : studentsById.get(current);

  function select(studentId: string) {
    const selected = available.find(({ id }) => id === studentId);

    if (!selected || selected.schaleDbId === current) {
      return;
    }

    const next = [
      ...characterIds,
    ];

    next[index] = selected.schaleDbId;
    onChange(next);

    if (current === undefined) {
      track("cafe_student_added", {
        source: "share",
        student_count: next.length,
      });
    }
  }

  return (
    <StudentSlot
      modal
      studentId={student?.id ?? null}
      students={available}
      label={t("tools.cafePlanner.students.addStudent")}
      searchPlaceholder={t("tools.cafePlanner.students.search")}
      clearLabel={(name) =>
        t("tools.cafePlanner.students.remove", {
          name,
        })
      }
      onSelect={select}
      onClear={() => onChange(others)}
    />
  );
}

function StudentsField({ characterIds, onChange }: StudentsFieldProps) {
  const t = useTranslations();

  const presentIds = usePresentIds(characterIds);

  const slots = [
    ...presentIds,
    null,
  ].slice(0, MAX_LAYOUT_STUDENTS);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">
        {t("tools.cafePlanner.share.students")}
      </legend>

      <p className="text-sm text-muted-foreground">
        {t("tools.cafePlanner.share.studentsHint", {
          max: MAX_LAYOUT_STUDENTS,
        })}
      </p>

      <div className="grid grid-cols-4 justify-items-center gap-x-1 gap-y-2 pt-1 sm:grid-cols-7">
        {slots.map((characterId, index) => (
          <RoomSlot
            key={characterId ?? "empty"}
            characterIds={presentIds}
            index={index}
            onChange={onChange}
          />
        ))}
      </div>
    </fieldset>
  );
}

function ShareSettings({ saved, onChange }: ShareSettingsProps) {
  const t = useTranslations();

  const { students } = useCafeData();

  const { visibility, showCreator, characterIds, docId, dirty, isShared } =
    saved;

  const link =
    docId && typeof window !== "undefined"
      ? `${window.location.origin}/cafe-planner/${docId}`
      : null;

  async function copyLink() {
    if (!link) {
      return;
    }

    try {
      await navigator.clipboard.writeText(link);
      toast.success(t("tools.cafePlanner.share.copied"));
      track("cafe_layout_link_copied");
    } catch {
      toast.error(t("tools.cafePlanner.share.copyFailed"));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <VisibilityField
        value={visibility}
        onChange={(next) =>
          onChange({
            visibility: next,
          })
        }
      />

      {visibility === "public" && (
        <ShowCreatorField
          value={showCreator}
          onChange={(next) =>
            onChange({
              showCreator: next,
            })
          }
        />
      )}

      {visibility === "public" && students && (
        <StudentsField
          characterIds={characterIds}
          onChange={(next) =>
            onChange({
              characterIds: next,
            })
          }
        />
      )}

      {visibility === "public" && link && (
        <div className="flex gap-2">
          <Input
            readOnly
            aria-label={t("tools.cafePlanner.share.link")}
            value={link}
            onFocus={(event) => event.target.select()}
          />

          <Button onClick={copyLink}>
            <CopyIcon />
            {t("tools.cafePlanner.share.copy")}
          </Button>
        </div>
      )}

      {visibility === "public" && dirty && (
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.share.pending")}
        </p>
      )}

      {visibility === "private" && isShared && (
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.share.stillPublic")}
        </p>
      )}
    </div>
  );
}

export function ShareDialog({
  open,
  onOpenChange,
  saved,
  signedIn,
  onChange,
  onMoveToAccount,
}: ShareDialogProps) {
  const t = useTranslations();

  function renderContent() {
    if (!saved) {
      return (
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.share.empty")}
        </p>
      );
    }

    if (saved.owner !== null) {
      return <ShareSettings saved={saved} onChange={onChange} />;
    }

    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.share.deviceOnly")}
        </p>

        {signedIn ? (
          <Button onClick={onMoveToAccount}>
            {t("tools.cafePlanner.layouts.moveToAccount")}
          </Button>
        ) : (
          <SignInButton mode="modal" oauthFlow="popup">
            <Button>{t("common.signIn")}</Button>
          </SignInButton>
        )}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("tools.cafePlanner.share.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.cafePlanner.share.description")}
          </DialogDescription>
        </DialogHeader>

        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
