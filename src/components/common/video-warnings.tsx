"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { VideoProblem, VideoState } from "@/lib/scan-video/video-state";

type VideoWarningsProps = {
  failed: {
    video: VideoState;
    problem: VideoProblem;
  }[];
  emptyText: string;
};

export function VideoWarnings({ failed, emptyText }: VideoWarningsProps) {
  const t = useTranslations();

  if (failed.length === 0) {
    return null;
  }

  return (
    <Alert variant="destructive">
      <TriangleAlertIcon />

      <AlertTitle>
        {t("tools.inventoryScanner.warnings.video.title", {
          count: failed.length,
        })}
      </AlertTitle>

      <AlertDescription>
        <ul className="flex flex-col gap-1">
          {failed.map(({ video, problem }) => (
            <li key={video.id}>
              <span className="font-medium">{video.name}</span>
              {": "}
              {problem === "empty"
                ? emptyText
                : t(`tools.inventoryScanner.warnings.video.${problem}`)}
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
