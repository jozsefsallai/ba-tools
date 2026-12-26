"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { VideoWarnings } from "@/components/common/video-warnings";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { GAME_SERVER_NAMES, type GameServer } from "@/lib/types";

type ScanWarningsProps = {
  loadFailed: boolean;
  unreadableNumbers: (number | undefined)[];
  otherServerNumbers: (number | undefined)[];
  failedVideos: ComponentProps<typeof VideoWarnings>["failed"];
  gameServer: GameServer;
};

export function ScanWarnings({
  loadFailed,
  unreadableNumbers,
  otherServerNumbers,
  failedVideos,
  gameServer,
}: ScanWarningsProps) {
  const t = useTranslations();

  return (
    <>
      {loadFailed && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>{t("tools.roster.scan.warnings.load.title")}</AlertTitle>

          <AlertDescription>
            {t("tools.roster.scan.warnings.load.description")}
          </AlertDescription>
        </Alert>
      )}

      {!loadFailed && unreadableNumbers.length > 0 && (
        <Alert variant="destructive">
          <TriangleAlertIcon />

          <AlertTitle>
            {t("tools.roster.scan.warnings.unreadable.title", {
              count: unreadableNumbers.length,
              screenshots: unreadableNumbers.join(", "),
            })}
          </AlertTitle>

          <AlertDescription>
            {t("tools.roster.scan.warnings.unreadable.description")}
          </AlertDescription>
        </Alert>
      )}

      <VideoWarnings
        failed={loadFailed ? [] : failedVideos}
        emptyText={t("tools.roster.scan.warnings.noStudent")}
      />

      {otherServerNumbers.length > 0 && (
        <Alert>
          <TriangleAlertIcon />

          <AlertTitle>
            {t("tools.roster.scan.warnings.server.title")}
          </AlertTitle>

          <AlertDescription>
            {t("tools.roster.scan.warnings.server.description", {
              count: otherServerNumbers.length,
              numbers: otherServerNumbers.join(", "),
              server: GAME_SERVER_NAMES[gameServer],
            })}
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
