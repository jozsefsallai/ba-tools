"use client";

import { useMutation, useQuery } from "convex/react";
import { ChevronLeftIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { usePVPSeasonDefaults } from "@/app/[locale]/pvp/_components/pvp-season-provider";
import { EmptyNotice } from "@/components/common/empty-state";
import { StudentCardRow } from "@/components/common/student-card-row";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStudents } from "@/hooks/use-students";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { buildPvpCounterSearchHref } from "@/lib/pvp/counter-link";
import type { PVPFormationPresetType, PVPSeasonNumber } from "@/lib/types";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

const MATCH_TYPE_LABEL_KEYS = {
  attack: "tools.pvp.presets.attack",
  defense: "tools.pvp.presets.defense",
  both: "tools.pvp.presets.both",
} as const satisfies Record<PVPFormationPresetType, string>;

type FormationPreset = Doc<"pvpFormationPreset">;

type FormationPresetCardProps = {
  seasonId: Id<"pvpSeason">;
  seasonNumber?: PVPSeasonNumber;
  preset: FormationPreset;
};

function FormationPresetCard({
  seasonId,
  seasonNumber,
  preset,
}: FormationPresetCardProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const remove = useMutation(api.pvp.deleteFormationPreset);

  return (
    <article
      className={cn(
        "flex flex-col gap-4 rounded-lg border p-4 max-md:min-w-0",
        preset.usedByMe &&
          "border-amber-400/60 shadow-[0_0_18px_rgba(251,191,36,0.18)]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{preset.name}</h2>

          <span className="text-xs uppercase text-muted-foreground">
            {t(MATCH_TYPE_LABEL_KEYS[preset.matchType ?? "both"])}
          </span>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {(preset.matchType === "defense" || preset.matchType === "both") &&
            seasonNumber && (
              <Button size="sm" variant="outline" asChild>
                <Link
                  href={buildPvpCounterSearchHref({
                    seasonNumber,
                    defenseTeam: preset.team,
                  })}
                >
                  {t("tools.pvp.presets.findCounters")}
                </Link>
              </Button>
            )}

          <Button size="sm" variant="outline" asChild>
            <Link href={`/pvp/${seasonId}/presets/formations/${preset._id}`}>
              {t("tools.pvp.presets.edit")}
            </Link>
          </Button>

          <ConfirmDialog
            title={t("tools.pvp.presets.deleteFormationTitle")}
            description={t("tools.pvp.presets.deleteFormationDescription")}
            confirmVariant="destructive"
            onConfirm={() =>
              remove({
                presetId: preset._id,
              }).then(() => track("pvp_formation_preset_deleted"))
            }
          >
            <Button size="sm" variant="destructive">
              {t("tools.pvp.presets.delete")}
            </Button>
          </ConfirmDialog>
        </div>
      </div>

      <StudentCardRow
        students={preset.team.map((item) =>
          item.studentId ? studentMap[item.studentId] : undefined,
        )}
      />
    </article>
  );
}

export function PVPFormationPresetsPage({
  seasonId,
}: {
  seasonId: Id<"pvpSeason">;
}) {
  const t = useTranslations();

  const presets = useQuery(api.pvp.listFormationPresets, {
    seasonId,
  });

  const seasonResult = usePVPSeasonDefaults();

  const [filter, setFilter] = useState<PVPFormationPresetType>("both");

  const visiblePresets = useMemo(
    () =>
      presets?.filter(
        (preset) =>
          filter === "both" ||
          !preset.matchType ||
          preset.matchType === "both" ||
          preset.matchType === filter,
      ),
    [
      filter,
      presets,
    ],
  );

  function presetList() {
    if (presets === undefined) {
      return (
        <div className="rounded-lg border p-6 text-sm text-muted-foreground">
          {t("tools.pvp.presets.loadingFormations")}
        </div>
      );
    }

    if (visiblePresets?.length === 0) {
      return <EmptyNotice>{t("tools.pvp.presets.noFormations")}</EmptyNotice>;
    }

    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {visiblePresets?.map((preset) => (
          <FormationPresetCard
            key={preset._id}
            seasonId={seasonId}
            seasonNumber={seasonResult?.season?.seasonNumber}
            preset={preset}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/pvp/${seasonId}`}>
              <ChevronLeftIcon />
            </Link>
          </Button>

          <h1 className="text-xl font-bold">
            {t("tools.pvp.presets.formationTitle")}
          </h1>
        </div>

        <Button asChild>
          <Link href={`/pvp/${seasonId}/presets/formations/new`}>
            {t("tools.pvp.presets.createFormation")}
          </Link>
        </Button>
      </div>

      <div className="flex w-full max-w-sm items-center gap-3">
        <Label htmlFor="formation-type-filter">
          {t("tools.pvp.presets.formationType")}
        </Label>

        <Select
          value={filter}
          onValueChange={(value) => setFilter(value as typeof filter)}
        >
          <SelectTrigger id="formation-type-filter" className="flex-1">
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="both">{t("tools.pvp.presets.both")}</SelectItem>

            <SelectItem value="attack">
              {t("tools.pvp.presets.attack")}
            </SelectItem>

            <SelectItem value="defense">
              {t("tools.pvp.presets.defense")}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {presetList()}
    </div>
  );
}
