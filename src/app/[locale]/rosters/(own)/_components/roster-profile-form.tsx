"use client";

import { ChevronDownIcon, DownloadIcon, UploadIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode, Ref } from "react";
import type {
  RosterDraft,
  RosterProfile,
} from "@/app/[locale]/rosters/(own)/_lib/roster-draft";
import {
  type RosterItem,
  studentShortName,
} from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import { ClampedNumberInput } from "@/components/common/clamped-number-input";
import { MarkdownTips } from "@/components/common/markdown-tips";
import { StudentPicker } from "@/components/common/student-picker";
import { ExportJustinRosterDialog } from "@/components/dialogs/export-justin-roster-dialog";
import { ImportJustinRosterDialog } from "@/components/dialogs/import-justin-roster-dialog";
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
import { Textarea } from "@/components/ui/textarea";
import { useStudents } from "@/hooks/use-students";
import {
  FRIEND_CODE_LENGTH,
  isValidFriendCode,
  sanitizeFriendCodeInput,
} from "@/lib/friend-code";
import { GAME_SERVER_NAMES, GAME_SERVERS, type GameServer } from "@/lib/types";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

type RosterProfileFormProps = {
  draft: RosterDraft;
  friendCodeRef: Ref<HTMLInputElement>;
  onChange: (changes: Partial<RosterProfile>) => void;
  onImport: (items: RosterItem[]) => void;
};

type FieldProps = {
  id: string;
  label: ReactNode;
  className?: string;
  children: ReactNode;
};

type RepresentativePickerProps = {
  id: string;
  student: RosterProfile["studentRep"];
  onChange: (student: RosterProfile["studentRep"]) => void;
};

function Field({ id, label, className, children }: FieldProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={id} className="h-4">
        {label}
      </Label>
      {children}
    </div>
  );
}

function RepresentativePicker({
  id,
  student,
  onChange,
}: RepresentativePickerProps) {
  const t = useTranslations();

  return (
    <div className="flex gap-2">
      <StudentPicker
        onStudentSelected={onChange}
        className="w-[min(22rem,calc(100vw-2rem))]"
      >
        <Button
          id={id}
          variant="outline"
          className="min-w-0 flex-1 justify-start font-normal"
        >
          {student && (
            <img
              src={buildStudentIconUrl(student)}
              alt=""
              className="size-6 rounded-sm object-cover"
            />
          )}

          <span className="truncate">
            {student ? studentShortName(student) : t("common.selectStudent")}
          </span>

          <ChevronDownIcon className="ml-auto opacity-50" />
        </Button>
      </StudentPicker>

      {student && (
        <Button
          variant="outline"
          size="icon"
          aria-label={t("tools.roster.editor.clearRepresentative")}
          onClick={() => onChange(null)}
        >
          <XIcon />
        </Button>
      )}
    </div>
  );
}

export function RosterProfileForm({
  draft,
  friendCodeRef,
  onChange,
  onImport,
}: RosterProfileFormProps) {
  const t = useTranslations();

  const { students } = useStudents();

  const friendCodeValid = isValidFriendCode(draft.friendCode);

  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
        <Field id="gameServer" label={t("common.gameServer")}>
          <Select
            value={draft.gameServer}
            onValueChange={(value) =>
              onChange({
                gameServer: value as GameServer,
              })
            }
          >
            <SelectTrigger id="gameServer" className="w-full">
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
        </Field>

        <Field id="friendCode" label={t("common.friendCode")}>
          <Input
            ref={friendCodeRef}
            id="friendCode"
            value={draft.friendCode}
            onChange={(event) =>
              onChange({
                friendCode: sanitizeFriendCodeInput(event.target.value),
              })
            }
            placeholder="ABCDEFGH"
            maxLength={FRIEND_CODE_LENGTH}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={!friendCodeValid}
            aria-describedby="friendCodeHint"
          />

          <p
            id="friendCodeHint"
            className={cn(
              "text-xs",
              friendCodeValid
                ? "text-muted-foreground"
                : "text-destructive dark:text-red-400",
            )}
          >
            {t("tools.roster.friendCodeRequirements")}
          </p>
        </Field>

        <Field
          id="name"
          label={
            <>
              {t("common.inGameNickname")}{" "}
              <small className="text-muted-foreground text-xs">
                {t("common.optional")}
              </small>
            </>
          }
        >
          <Input
            id="name"
            value={draft.name}
            onChange={(event) =>
              onChange({
                name: event.target.value,
              })
            }
            placeholder="Joe"
          />
        </Field>

        <Field id="accountLevel" label={t("common.accountLevel")}>
          <ClampedNumberInput
            id="accountLevel"
            min={1}
            max={90}
            value={draft.accountLevel}
            onValueChange={(accountLevel) =>
              onChange({
                accountLevel,
              })
            }
          />
        </Field>

        <Field id="studentRep" label={t("common.studentRep")}>
          <RepresentativePicker
            id="studentRep"
            student={draft.studentRep}
            onChange={(studentRep) =>
              onChange({
                studentRep,
              })
            }
          />
        </Field>

        <Field id="visibility" label={t("common.visibility")}>
          <Select
            value={draft.visibility}
            onValueChange={(value) =>
              onChange({
                visibility: value as RosterProfile["visibility"],
              })
            }
          >
            <SelectTrigger id="visibility" className="w-full">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="private">{t("common.private")}</SelectItem>
              <SelectItem value="public">{t("common.public")}</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <Field
          id="introduction"
          className="sm:col-span-2"
          label={
            <>
              {t("common.introduction")}{" "}
              <small className="text-muted-foreground text-xs">
                {t("common.optionalSupportsMarkdown")}
              </small>
            </>
          }
        >
          <Textarea
            id="introduction"
            value={draft.introduction}
            onChange={(event) =>
              onChange({
                introduction: event.target.value,
              })
            }
            placeholder="Hello."
            className="min-h-24"
          />

          <MarkdownTips />
        </Field>
      </div>

      <section className="flex flex-col gap-3 border-t pt-6">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">Justin Planner</h2>

          <p className="text-muted-foreground text-sm">
            {t("tools.roster.editor.justinPlanner")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <ImportJustinRosterDialog students={students} onImport={onImport}>
            <Button variant="outline">
              <UploadIcon />
              {t("tools.roster.editor.importJustinPlanner.trigger")}
            </Button>
          </ImportJustinRosterDialog>

          <ExportJustinRosterDialog rosterItems={draft.items}>
            <Button variant="outline">
              <DownloadIcon />
              {t("tools.roster.editor.exportJustinPlanner.trigger")}
            </Button>
          </ExportJustinRosterDialog>
        </div>
      </section>
    </div>
  );
}
