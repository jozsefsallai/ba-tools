"use client";

import { ChevronDownIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useId, useState } from "react";
import { Field } from "@/components/common/form-fields";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStudents } from "@/hooks/use-students";
import {
  FRIEND_CODE_LENGTH,
  isValidFriendCode,
  sanitizeFriendCodeInput,
} from "@/lib/friend-code";
import type { GameAccountFields } from "@/lib/game-accounts/groups";
import { GAME_SERVER_NAMES, GAME_SERVERS, type GameServer } from "@/lib/types";
import { buildStudentIconUrl } from "@/lib/url";

const EMPTY_FIELDS: GameAccountFields = {
  name: "",
  gameServer: "JP",
};

export type GameAccountFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  initial?: GameAccountFields;
  servers?: readonly GameServer[];
  friendCodeLocked?: boolean;
  friendCodeRequired?: boolean;
  onSubmit: (fields: GameAccountFields) => Promise<boolean> | boolean;
};

type RepresentativeFieldProps = {
  studentId: string | undefined;
  onChange: (studentId: string | undefined) => void;
};

function RepresentativeField({
  studentId,
  onChange,
}: RepresentativeFieldProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const student = studentId ? studentMap[studentId] : undefined;

  return (
    <div className="flex gap-2">
      <StudentPicker
        modal
        onStudentSelected={({ id }) => onChange(id)}
        className="w-[min(22rem,calc(100vw-4rem))]"
      >
        <Button
          type="button"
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
            {student?.name ?? t("common.selectStudent")}
          </span>

          <ChevronDownIcon className="ml-auto opacity-50" />
        </Button>
      </StudentPicker>

      {student && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t("common.gameAccounts.form.clearRepresentative")}
          onClick={() => onChange(undefined)}
        >
          <XIcon />
        </Button>
      )}
    </div>
  );
}

export function GameAccountFormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  initial = EMPTY_FIELDS,
  servers = GAME_SERVERS,
  friendCodeLocked = false,
  friendCodeRequired = false,
  onSubmit,
}: GameAccountFormDialogProps) {
  const t = useTranslations();

  const id = useId();

  const [fields, setFields] = useState(initial);
  const [saving, setSaving] = useState(false);

  // Reset only when the dialog opens, not on every live account update.
  useEffect(() => {
    if (open) {
      setFields(initial);
    }
  }, [
    open,
  ]);

  const friendCode = fields.friendCode ?? "";

  const friendCodeValid =
    friendCode === "" ? !friendCodeRequired : isValidFriendCode(friendCode);

  const valid = fields.name.trim() !== "" && friendCodeValid;

  function change(changes: Partial<GameAccountFields>) {
    setFields((current) => ({
      ...current,
      ...changes,
    }));
  }

  function friendCodeHint() {
    if (friendCodeLocked) {
      return t("common.gameAccounts.form.friendCodeLocked");
    }

    return friendCodeRequired
      ? t("common.gameAccounts.form.friendCodeRequired")
      : t("common.gameAccounts.form.friendCodeOptional");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    // The dialog can be inside another form, and React's events bubble to it
    event.stopPropagation();

    if (!valid || saving) {
      return;
    }

    setSaving(true);

    const saved = await onSubmit({
      ...fields,
      name: fields.name.trim(),
      friendCode: friendCode || undefined,
    });

    setSaving(false);

    if (saved) {
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <Field
              label={t("common.gameAccounts.form.name")}
              htmlFor={`${id}-name`}
            >
              <Input
                id={`${id}-name`}
                value={fields.name}
                placeholder={t("common.gameAccounts.form.namePlaceholder")}
                onChange={(event) =>
                  change({
                    name: event.target.value,
                  })
                }
              />
            </Field>

            <Field label={t("common.gameServer")} htmlFor={`${id}-server`}>
              <Select
                value={fields.gameServer}
                onValueChange={(value) =>
                  change({
                    gameServer: value as GameServer,
                  })
                }
              >
                <SelectTrigger id={`${id}-server`}>
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {servers.map((server) => (
                    <SelectItem key={server} value={server}>
                      {GAME_SERVER_NAMES[server]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field
              label={t("common.friendCode")}
              htmlFor={`${id}-friend-code`}
              hint={friendCodeHint()}
            >
              <Input
                id={`${id}-friend-code`}
                value={friendCode}
                disabled={friendCodeLocked}
                onChange={(event) =>
                  change({
                    friendCode: sanitizeFriendCodeInput(event.target.value),
                  })
                }
                placeholder="ABCDEFGH"
                maxLength={FRIEND_CODE_LENGTH}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={friendCode !== "" && !friendCodeValid}
              />
            </Field>

            <Field label={t("common.studentRep")}>
              <RepresentativeField
                studentId={fields.studentRepId}
                onChange={(studentRepId) =>
                  change({
                    studentRepId,
                  })
                }
              />
            </Field>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("common.cancel")}
            </Button>

            <Button type="submit" disabled={!valid || saving}>
              {saving ? t("common.saving") : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
