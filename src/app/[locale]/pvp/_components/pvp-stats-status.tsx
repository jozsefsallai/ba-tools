"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { Translate } from "@/i18n/types";
import { api } from "~convex/api";

type StatsStatus = NonNullable<
  FunctionReturnType<typeof api.pvpStats.getStatus>
>;

function formatRemaining(milliseconds: number) {
  if (milliseconds <= 0) {
    return "0m";
  }

  const totalMinutes = Math.ceil(milliseconds / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }

  return `${hours}h ${minutes}m`;
}

function describeNextUpdate(status: StatsStatus, now: number, t: Translate) {
  if (status.isUpdating) {
    return t("tools.pvp.stats.status.updating");
  }

  if (!status.nextExpectedAt) {
    return t("tools.pvp.stats.status.unknown");
  }

  if (status.nextExpectedAt <= now) {
    return t("tools.pvp.stats.status.due");
  }

  return t("tools.pvp.stats.status.in", {
    duration: formatRemaining(status.nextExpectedAt - now),
  });
}

export function PVPStatsStatus() {
  const t = useTranslations();

  const status = useQuery(api.pvpStats.getStatus);

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);

    return () => window.clearInterval(timer);
  }, []);

  if (!status) {
    return null;
  }

  const lastUpdated = status.lastCompletedAt
    ? new Date(status.lastCompletedAt).toLocaleString()
    : t("tools.pvp.stats.status.never");

  const nextUpdate = describeNextUpdate(status, now, t);

  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
      <p>
        {t("tools.pvp.stats.status.label", {
          lastUpdated,
          nextUpdate,
        })}
      </p>

      {"traitsReady" in status && status.traitsReady !== true && (
        <p>{t("tools.pvp.stats.status.traitsUpdating")}</p>
      )}
    </div>
  );
}
