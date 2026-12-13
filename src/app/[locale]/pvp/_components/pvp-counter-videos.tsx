"use client";

import { usePaginatedQuery } from "convex/react";
import type { FunctionArgs } from "convex/server";
import { PlayIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { PVPSeasonNumber } from "@/lib/types";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";

const INITIAL_VIDEOS = 3;
const VIDEOS_PER_PAGE = 5;

type Team = FunctionArgs<typeof api.pvpStats.getMatchVideos>["attackTeam"];

type PVPCounterVideosProps = {
  seasonNumber: PVPSeasonNumber;
  attackTeam: Team;
  defenseTeam: Team;
  dividerClassName?: string;
};

export function PVPCounterVideos({
  seasonNumber,
  attackTeam,
  defenseTeam,
  dividerClassName,
}: PVPCounterVideosProps) {
  const t = useTranslations();

  const [visibleCount, setVisibleCount] = useState(INITIAL_VIDEOS);

  const { results, status, loadMore } = usePaginatedQuery(
    api.pvpStats.getMatchVideos,
    {
      seasonNumber,
      attackTeam,
      defenseTeam,
    },
    {
      initialNumItems: INITIAL_VIDEOS,
    },
  );

  const videos = useMemo(
    () => [
      ...new Set(results),
    ],
    [
      results,
    ],
  );

  useEffect(() => {
    if (videos.length <= visibleCount && status === "CanLoadMore") {
      loadMore(VIDEOS_PER_PAGE);
    }
  }, [
    videos.length,
    visibleCount,
    status,
    loadMore,
  ]);

  if (videos.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        "flex w-full flex-wrap items-center gap-2 border-t pt-3",
        dividerClassName,
      )}
    >
      <span className="mr-1 text-xs text-muted-foreground">
        {t("tools.pvp.stats.matchVideos")}
      </span>

      {videos.slice(0, visibleCount).map((url, index) => (
        <Button key={url} asChild variant="outline" size="xs">
          <a href={url} target="_blank" rel="noopener noreferrer">
            <PlayIcon data-icon="inline-start" />

            {t("tools.pvp.stats.watchVideo", {
              number: index + 1,
            })}
          </a>
        </Button>
      ))}

      {videos.length > visibleCount && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => setVisibleCount((count) => count + VIDEOS_PER_PAGE)}
        >
          {t("tools.pvp.stats.loadMoreVideos")}
        </Button>
      )}
    </div>
  );
}
