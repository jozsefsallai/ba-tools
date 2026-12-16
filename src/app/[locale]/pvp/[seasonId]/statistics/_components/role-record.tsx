"use client";

import { ShieldIcon, SwordIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { RecordGauge } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/record-gauge";
import { ROLE_COLORS } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/colors";
import {
  RECENT_BATTLES,
  recordOf,
  type SeasonMatch,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import type { PVPMatchType } from "@/lib/types";
import { cn } from "@/lib/utils";

const ROLE_ICONS = {
  attack: SwordIcon,
  defense: ShieldIcon,
};

type RoleRecordProps = {
  matches: SeasonMatch[];
  battleRole: PVPMatchType;
};

function RecentForm({ matches, battleRole }: RoleRecordProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  const recent = matches.slice(-RECENT_BATTLES);
  const record = recordOf(recent);

  return (
    <div className="flex items-end justify-between gap-4">
      <div
        role="img"
        aria-label={t("tools.pvp.statistics.recordLabel", record)}
        className="flex h-6 -skew-x-12 items-end gap-[3px]"
      >
        {recent.map((match, index) => (
          <span
            key={index}
            className={cn(
              "w-1.5 rounded-[1px] sm:w-2",
              match.won ? "h-full" : "h-2 bg-neutral-300 dark:bg-neutral-600",
            )}
            style={
              match.won
                ? {
                    backgroundColor: ROLE_COLORS[battleRole],
                  }
                : undefined
            }
          />
        ))}
      </div>

      <p className="text-right text-sm text-muted-foreground">
        {t.rich("tools.pvp.statistics.recentForm", {
          count: recent.length,
          rate: format.rate(record),
          strong: (chunks) => (
            <span className="font-semibold text-foreground">{chunks}</span>
          ),
        })}
      </p>
    </div>
  );
}

export function RoleRecord({ matches, battleRole }: RoleRecordProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  const Icon = ROLE_ICONS[battleRole];
  const record = recordOf(matches);

  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-md border p-4 sm:p-5">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 font-semibold">
            <Icon
              className="size-4"
              style={{
                color: ROLE_COLORS[battleRole],
              }}
            />

            {t(`tools.pvp.statistics.roles.${battleRole}`)}
          </h2>

          <p className="text-sm text-muted-foreground">
            {t(`tools.pvp.statistics.results.${battleRole}`, record)}
          </p>
        </div>

        <span className="font-nexon-football-gothic text-5xl leading-none font-bold italic">
          {format.rate(record)}
        </span>
      </div>

      <RecordGauge record={record} battleRole={battleRole} className="h-4" />

      {matches.length > 0 && (
        <RecentForm matches={matches} battleRole={battleRole} />
      )}
    </div>
  );
}
