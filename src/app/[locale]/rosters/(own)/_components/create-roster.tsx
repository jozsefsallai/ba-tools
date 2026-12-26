"use client";

import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { ClampedNumberInput } from "@/components/common/clamped-number-input";
import { MarkdownTips } from "@/components/common/markdown-tips";
import { VisibilityField } from "@/components/common/visibility-fields";
import { GameAccountPicker } from "@/components/game-accounts/game-account-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useNewRecordAccount } from "@/hooks/use-game-accounts";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import { getErrorMessage } from "@/lib/convex-error";
import {
  FRIEND_CODE_LENGTH,
  isValidFriendCode,
  sanitizeFriendCodeInput,
} from "@/lib/friend-code";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

type RosterVisibility = Doc<"roster">["visibility"];

export function CreateRoster() {
  const t = useTranslations();

  const router = useRouter();

  const rosters = useQuery(api.roster.getOwn, {});

  const createMutation = useMutation(api.roster.create);

  const [picked, setPicked] = useState<Id<"gameAccount"> | null>(null);
  const [introduction, setIntroduction] = useState("");
  const [visibility, setVisibility] = useState<RosterVisibility>("private");
  const [accountLevel, setAccountLevel] = useState<number>(1);
  const [saving, setSaving] = useState(false);

  const [typedFriendCodes, setTypedFriendCodes] = useState<
    Record<Id<"gameAccount">, string>
  >({});

  const gameAccount = useNewRecordAccount({
    table: "roster",
    records: rosters,
    picked,
  });

  const typedFriendCode = gameAccount ? typedFriendCodes[gameAccount._id] : "";
  const friendCode = gameAccount?.friendCode ?? typedFriendCode ?? "";
  const valid = rosters !== undefined && isValidFriendCode(friendCode);

  async function handleCreate() {
    if (!valid || !gameAccount || saving) {
      return;
    }

    setSaving(true);

    try {
      const id = await createMutation({
        gameAccountId: gameAccount._id,
        friendCode,
        introduction: introduction.length > 0 ? introduction : undefined,
        visibility,
        accountLevel,
      });

      if (visibility === "public") {
        await revalidateRosterPublicCache(gameAccount.gameServer, friendCode);
      }

      track("roster_saved", {
        is_new: true,
        visibility,
        game_server: gameAccount.gameServer,
        student_count: 0,
        featured_count: 0,
        has_representative: !!gameAccount.studentRepId,
      });

      toast.success(t("tools.roster.create.toasts.success"));

      router.push(`/rosters/edit/${id}`);
    } catch (err) {
      console.error("Failed to create roster", err);

      toast.error(t("tools.roster.create.toasts.fail"), {
        description: getErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">{t("tools.roster.create.title")}</h2>

      <GameAccountPicker
        table="roster"
        records={rosters}
        value={gameAccount?._id}
        onChange={setPicked}
      />

      {gameAccount && !gameAccount.friendCode && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="friendCode">{t("common.friendCode")}</Label>

          <Input
            id="friendCode"
            value={friendCode}
            onChange={(e) =>
              setTypedFriendCodes({
                ...typedFriendCodes,
                [gameAccount._id]: sanitizeFriendCodeInput(e.target.value),
              })
            }
            placeholder="ABCDEFGH"
            maxLength={FRIEND_CODE_LENGTH}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
          />

          <p className="text-muted-foreground text-xs">
            {t("tools.roster.friendCodeRequirements")}{" "}
            {t("tools.roster.create.friendCodeSaved")}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="accountLevel">{t("common.accountLevel")}</Label>

        <ClampedNumberInput
          id="accountLevel"
          min={1}
          max={90}
          value={accountLevel}
          onValueChange={setAccountLevel}
          placeholder="1"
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

      <VisibilityField value={visibility} onChange={setVisibility} />

      <div>
        <Button
          onClick={handleCreate}
          disabled={!valid || !gameAccount || saving}
        >
          {t("tools.roster.create.submit")}
        </Button>
      </div>
    </div>
  );
}
