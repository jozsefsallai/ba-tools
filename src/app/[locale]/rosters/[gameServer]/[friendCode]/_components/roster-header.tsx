"use client";

import { ImageIcon, LinkIcon, PencilIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { CopyButton } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/copy-button";
import { CopyFriendCodeButton } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/copy-friend-code-button";
import type { PublicRoster } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/roster-view";
import { MarkdownRenderer } from "@/components/common/markdown-renderer";
import { Button } from "@/components/ui/button";
import { useStudents } from "@/hooks/use-students";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { OG_DESIGN_VERSION } from "@/lib/og/registry";
import { GAME_SERVER_NAMES } from "@/lib/types";
import { buildStudentPortraitUrl } from "@/lib/url";

type RosterHeaderProps = {
  roster: PublicRoster;
};

async function fetchImage(url: string) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Failed to fetch the image card");
  }

  return response.blob();
}

function RosterActions({ roster }: RosterHeaderProps) {
  const t = useTranslations();

  const locale = useLocale();

  const { gameServer, friendCode, lastUpdated } = roster;

  const path = `/rosters/${gameServer}/${friendCode}`;
  const isPublic = roster.visibility === "public";

  // Only the owner gets this field
  const isOwn = "userId" in roster;

  async function copyLink() {
    await navigator.clipboard.writeText(
      new URL(path, window.location.origin).toString(),
    );

    track("roster_link_copied", {
      source: "public_view",
    });
  }

  async function copyImage() {
    const imageUrl = `${locale === "ja" ? "/ja" : ""}${path}/opengraph-image?v=${lastUpdated}&design=${OG_DESIGN_VERSION}`;

    // Safari only allows this right after the click, so it can't wait for the image first
    await navigator.clipboard.write([
      new ClipboardItem({
        "image/png": fetchImage(imageUrl),
      }),
    ]);

    track("roster_image_copied");
  }

  return (
    <div className="flex flex-wrap gap-2">
      <CopyFriendCodeButton
        friendCode={friendCode}
        className="max-sm:grow tabular-nums"
      >
        {t("common.friendCode")}: {friendCode}
      </CopyFriendCodeButton>

      {isPublic && (
        <CopyButton
          variant="outline"
          icon={LinkIcon}
          copiedText={t("tools.roster.editor.toasts.shareLinkCopied")}
          failedText={t("tools.roster.editor.toasts.shareLinkCopyFailed")}
          onCopy={copyLink}
        >
          {t("tools.roster.view.copyShareLink")}
        </CopyButton>
      )}

      {isPublic && isOwn && (
        <CopyButton
          variant="outline"
          icon={ImageIcon}
          copiedText={t("tools.roster.view.toasts.imageCardCopied")}
          failedText={t("tools.roster.view.toasts.imageCardCopyFailed")}
          onCopy={copyImage}
        >
          {t("tools.roster.view.copyImageCard")}
        </CopyButton>
      )}

      {isOwn && (
        <Button variant="outline" asChild>
          <Link href={`/rosters/edit/${roster._id}`}>
            <PencilIcon />
            {t("tools.roster.editor.title")}
          </Link>
        </Button>
      )}
    </div>
  );
}

export function RosterHeader({ roster }: RosterHeaderProps) {
  const t = useTranslations();

  const format = useFormatter();

  const { students } = useStudents();

  const representative = students.find(({ id }) => id === roster.studentRepId);

  // UTC, so that the server and the browser render the same day
  const lastUpdated = format.dateTime(new Date(roster.lastUpdated), {
    dateStyle: "long",
    timeZone: "UTC",
  });

  return (
    <header className="flex flex-col gap-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 sm:gap-x-5">
        {representative && (
          <img
            src={buildStudentPortraitUrl(representative)}
            alt={representative.name}
            className="w-20 rounded-md sm:row-span-2 sm:w-32"
          />
        )}

        <div className="col-start-2 flex min-w-0 flex-col gap-1 self-center sm:self-end">
          <h1 className="font-nexon-football-gothic text-2xl font-bold wrap-anywhere italic sm:text-3xl">
            {roster.name?.trim() || roster.friendCode}
          </h1>

          <p className="text-sm">
            {GAME_SERVER_NAMES[roster.gameServer]} / Lv. {roster.accountLevel}
          </p>

          <p className="text-muted-foreground text-xs">
            {t("tools.roster.view.lastUpdated")} {lastUpdated}
          </p>
        </div>

        <div className="max-sm:col-span-2 sm:col-start-2 sm:self-start">
          <RosterActions roster={roster} />
        </div>
      </div>

      {roster.introduction && (
        <div className="prose prose-sm dark:prose-invert prose-p:my-1 prose-headings:mt-4 max-w-prose wrap-anywhere">
          <MarkdownRenderer>{roster.introduction}</MarkdownRenderer>
        </div>
      )}
    </header>
  );
}
