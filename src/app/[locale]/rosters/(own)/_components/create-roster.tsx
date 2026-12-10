"use client";

import { useMutation } from "convex/react";
import { ChevronDownIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { MarkdownTips } from "@/components/common/markdown-tips";
import { StudentPicker } from "@/components/common/student-picker";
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
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import type { LayoutStudent } from "@/lib/data/layout-students";
import {
  FRIEND_CODE_LENGTH,
  isValidFriendCode,
  sanitizeFriendCodeInput,
} from "@/lib/friend-code";
import { GAME_SERVER_NAMES, GAME_SERVERS, type GameServer } from "@/lib/types";
import { api } from "~convex/api";

export function CreateRoster() {
  const t = useTranslations();

  const [name, setName] = useState("");
  const [introduction, setIntroduction] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [accountLevel, setAccountLevel] = useState<number>(1);
  const [studentRep, setStudentRep] = useState<LayoutStudent | null>(null);
  const [gameServer, setGameServer] = useState<GameServer>("JP");
  const [friendCode, setFriendCode] = useState("");

  const router = useRouter();

  const createMutation = useMutation(api.roster.create);
  const friendCodeValid = isValidFriendCode(friendCode);

  async function handleCreate() {
    if (!friendCodeValid) {
      return;
    }

    try {
      const id = await createMutation({
        name: name.length > 0 ? name : undefined,
        introduction: introduction.length > 0 ? introduction : undefined,
        visibility,
        accountLevel,
        studentRepId: studentRep ? studentRep.id : undefined,
        gameServer,
        friendCode,
      });

      if (visibility === "public") {
        await revalidateRosterPublicCache(gameServer, friendCode);
      }

      track("roster_saved", {
        is_new: true,
        visibility,
        game_server: gameServer,
        student_count: 0,
        featured_count: 0,
        has_representative: !!studentRep,
      });

      toast.success(t("tools.roster.create.toasts.success"));
      router.push(`/rosters/edit/${id}`);
    } catch (err) {
      console.error("Failed to create roster", err);
      toast.error(t("tools.roster.create.toasts.fail"));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">{t("tools.roster.create.title")}</h2>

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

      <div>
        <Button
          onClick={handleCreate}
          disabled={name.length === 0 || !friendCodeValid}
        >
          {t("tools.roster.create.submit")}
        </Button>
      </div>
    </div>
  );
}
