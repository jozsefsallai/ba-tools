"use client";

import { useAuth } from "@clerk/nextjs";
import { CheckIcon, ImageIcon, LinkIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { track } from "@/lib/analytics/posthog.client";
import { useQueryWithStatus } from "@/lib/convex";
import { OG_DESIGN_VERSION } from "@/lib/og/registry";
import type { GameServer } from "@/lib/types";
import { api } from "~convex/api";
import type { Doc } from "~convex/dataModel";

const COPIED_RESET_MS = 3000;

type RosterOwnerActionsProps = {
  gameServer: GameServer;
  friendCode: string;
  lastUpdated: number;
  visibility: Doc<"roster">["visibility"];
};

export function RosterOwnerActions({
  gameServer,
  friendCode,
  lastUpdated,
  visibility,
}: RosterOwnerActionsProps) {
  const t = useTranslations();

  const locale = useLocale();

  const { isSignedIn } = useAuth();

  const ownRostersQuery = useQueryWithStatus(
    api.roster.getOwn,
    isSignedIn ? {} : "skip",
  );

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);

  const isOwnRoster = useMemo(() => {
    if (ownRostersQuery.status !== "success") {
      return false;
    }

    return ownRostersQuery.data.some(
      (roster) =>
        roster.gameServer === gameServer && roster.friendCode === friendCode,
    );
  }, [
    ownRostersQuery.status,
    ownRostersQuery.data,
    gameServer,
    friendCode,
  ]);

  const publicRosterPath = `/rosters/${gameServer}/${friendCode}`;
  const canCopyImage = visibility === "public";

  const handleCopyLink = useCallback(async () => {
    if (copiedLink) {
      return;
    }

    try {
      const url = new URL(publicRosterPath, window.location.origin).toString();

      await navigator.clipboard.writeText(url);

      setCopiedLink(true);

      track("roster_link_copied", {
        source: "public_view",
      });

      toast.success(t("tools.roster.editor.toasts.shareLinkCopied"));
    } catch (err) {
      console.error(err);
      toast.error(t("tools.roster.editor.toasts.shareLinkCopyFailed"));
    } finally {
      setTimeout(() => {
        setCopiedLink(false);
      }, COPIED_RESET_MS);
    }
  }, [
    copiedLink,
    publicRosterPath,
    t,
  ]);

  const handleCopyImage = useCallback(async () => {
    if (copiedImage || !canCopyImage) {
      return;
    }

    setCopiedImage(true);

    try {
      const ogImageUrl = `${locale === "ja" ? "/ja" : ""}${publicRosterPath}/opengraph-image?v=${lastUpdated}&design=${OG_DESIGN_VERSION}`;

      const response = await fetch(ogImageUrl);

      if (!response.ok) {
        throw new Error("Failed to fetch OG image");
      }

      const blob = await response.blob();

      await navigator.clipboard.write([
        new ClipboardItem({
          [blob.type]: blob,
        }),
      ]);

      track("roster_image_copied");
      toast.success(t("tools.roster.view.toasts.imageCardCopied"));
    } catch (err) {
      console.error(err);
      toast.error(t("tools.roster.view.toasts.imageCardCopyFailed"));
    } finally {
      setTimeout(() => {
        setCopiedImage(false);
      }, COPIED_RESET_MS);
    }
  }, [
    canCopyImage,
    copiedImage,
    lastUpdated,
    locale,
    publicRosterPath,
    t,
  ]);

  if (!isOwnRoster) {
    return null;
  }

  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex shrink-0 items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={handleCopyLink}
              disabled={copiedLink}
            >
              {copiedLink ? <CheckIcon /> : <LinkIcon />}

              <span className="sr-only">
                {t("tools.roster.view.copyShareLink")}
              </span>
            </Button>
          </TooltipTrigger>

          <TooltipContent>
            {copiedLink
              ? t("tools.roster.editor.shareLinkCopied")
              : t("tools.roster.view.copyShareLink")}
          </TooltipContent>
        </Tooltip>

        {canCopyImage && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                onClick={handleCopyImage}
                disabled={copiedImage}
              >
                {copiedImage ? <CheckIcon /> : <ImageIcon />}

                <span className="sr-only">
                  {t("tools.roster.view.copyImageCard")}
                </span>
              </Button>
            </TooltipTrigger>

            <TooltipContent>
              {copiedImage
                ? t("tools.roster.view.imageCardCopied")
                : t("tools.roster.view.copyImageCard")}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
}
