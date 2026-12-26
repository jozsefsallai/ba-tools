"use client";

import { CheckIcon, CopyIcon, ExternalLinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import type { RosterDraft } from "@/app/[locale]/rosters/(own)/_lib/roster-draft";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { isValidFriendCode } from "@/lib/friend-code";
import { GAME_SERVER_NAMES } from "@/lib/types";

const COPIED_DURATION = 3000;

type RosterEditorHeaderProps = {
  draft: RosterDraft;
  /** Its page and link are of what's saved, not of what's being edited */
  saved: RosterDraft;
};

function ShareLinkButton({ path }: { path: string }) {
  const t = useTranslations();

  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (copied) {
      return;
    }

    try {
      await navigator.clipboard.writeText(
        new URL(path, window.location.origin).toString(),
      );

      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_DURATION);

      track("roster_link_copied", {
        source: "editor",
      });

      toast.success(t("tools.roster.editor.toasts.shareLinkCopied"));
    } catch (error) {
      console.error(error);
      toast.error(t("tools.roster.editor.toasts.shareLinkCopyFailed"));
    }
  }

  return (
    <Button variant="outline" onClick={handleCopy}>
      {copied ? <CheckIcon /> : <CopyIcon />}

      {copied
        ? t("tools.roster.editor.shareLinkCopied")
        : t("tools.roster.editor.copyShareLink")}
    </Button>
  );
}

export function RosterEditorHeader({ draft, saved }: RosterEditorHeaderProps) {
  const t = useTranslations();

  const path = isValidFriendCode(saved.friendCode)
    ? `/rosters/${saved.gameServer}/${saved.friendCode}`
    : null;

  const details = [
    GAME_SERVER_NAMES[draft.gameServer],
    draft.friendCode,
    `Lv. ${draft.accountLevel}`,
    t(`common.${draft.visibility}`),
  ];

  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="flex min-w-0 grow items-center gap-4">
        {draft.studentRep && (
          <StudentIconTile
            student={draft.studentRep}
            className="ml-1.5 size-12 rounded-md"
          />
        )}

        <div className="min-w-0">
          <h1 className="text-xl font-bold break-words">
            {draft.name || t("tools.roster.unnamed")}
          </h1>

          <p className="text-muted-foreground text-sm">
            {details.filter(Boolean).join(" / ")}
          </p>
        </div>
      </div>

      {path && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href={path} target="_blank" rel="noopener noreferrer">
              <ExternalLinkIcon />
              {t("tools.roster.editor.openPublicPage")}
            </Link>
          </Button>

          {saved.visibility === "public" && <ShareLinkButton path={path} />}
        </div>
      )}
    </header>
  );
}
