"use client";

import { useMutation, useQuery } from "convex/react";
import { ChevronLeftIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PVPBreadcrumbs } from "@/app/[locale]/pvp/_components/pvp-breadcrumbs";
import { PVPMatchFormationEditor } from "@/app/[locale]/pvp/_components/pvp-match-formation-editor";
import { usePVPSeasonDefaults } from "@/app/[locale]/pvp/_components/pvp-season-provider";
import {
  emptyTeam,
  moveSlot,
  toFormationItem,
  toFormationRecord,
} from "@/app/[locale]/pvp/_lib/team";
import type {
  PVPEnemyTeam,
  PVPFormationPresetType,
  PVPFormationStudentItem,
} from "@/app/[locale]/pvp/_lib/types";
import { EmptyNotice } from "@/components/common/empty-state";
import { MessageBox } from "@/components/common/message-box";
import { StudentCardRow } from "@/components/common/student-card-row";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Storage } from "@/lib/storage";
import type { PVPSeasonNumber } from "@/lib/types";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

type PVPEnemyTeamCardProps = {
  team: PVPEnemyTeam & {
    updatedAt: number;
  };
  seasonNumber?: PVPSeasonNumber;
  onEdit(): void;
};

const teamFilterStorage = new Storage<PVPFormationPresetType>(
  "pvp_enemy_team_filter_v1",
);

function isPresetType(value: unknown): value is PVPFormationPresetType {
  return value === "both" || value === "attack" || value === "defense";
}

function hasRole(
  roles: PVPFormationPresetType,
  role: Exclude<PVPFormationPresetType, "both">,
) {
  return roles === role || roles === "both";
}

function PVPEnemyTeamCard({
  team,
  seasonNumber,
  onEdit,
}: PVPEnemyTeamCardProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const deleteTeam = useMutation(api.pvp.deleteEnemyTeam);

  const manualTeamId = team.manualTeamId as Id<"pvpEnemyTeam"> | undefined;

  return (
    <article className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border p-4">
      <div className="flex w-28 flex-col gap-1 text-sm text-muted-foreground">
        <span>{new Date(team.updatedAt).toLocaleDateString()}</span>

        <span className="flex flex-wrap gap-1">
          {hasRole(team.roles, "attack") && (
            <Badge variant="outline">{t("tools.pvp.presets.attack")}</Badge>
          )}

          {hasRole(team.roles, "defense") && (
            <Badge variant="outline">{t("tools.pvp.presets.defense")}</Badge>
          )}
        </span>
      </div>

      <StudentCardRow
        className="min-w-0 max-md:basis-full"
        students={team.team.map((item) =>
          item.studentId ? studentMap[item.studentId] : undefined,
        )}
      />

      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        <Badge variant="secondary" className="gap-3">
          {t.rich("tools.pvp.presets.encounters", {
            ...team.encounterCounts,
            stat: (children) => <span>{children}</span>,
            muted: (children) => (
              <span className="text-muted-foreground mx-0.5">{children}</span>
            ),
          })}
        </Badge>

        <div className="flex flex-wrap justify-end gap-2">
          {hasRole(team.roles, "defense") && seasonNumber && (
            <Button size="sm" variant="outline" asChild>
              <Link
                href={buildPvpCounterSearchHref({
                  seasonNumber,
                  defenseTeam: team.team,
                })}
              >
                {t("tools.pvp.presets.findCounters")}
              </Link>
            </Button>
          )}

          {manualTeamId && (
            <Button size="sm" variant="outline" onClick={onEdit}>
              {t("tools.pvp.presets.edit")}
            </Button>
          )}

          {manualTeamId && (
            <ConfirmDialog
              title={t("tools.pvp.presets.deleteTeamTitle")}
              description={t("tools.pvp.presets.deleteTeamDescription")}
              confirmVariant="destructive"
              onConfirm={() =>
                deleteTeam({
                  teamId: manualTeamId,
                }).then(() => track("pvp_enemy_team_deleted"))
              }
            >
              <Button size="sm" variant="destructive">
                {t("tools.pvp.presets.delete")}
              </Button>
            </ConfirmDialog>
          )}
        </div>
      </div>
    </article>
  );
}

export function PVPEnemyPresetTeamsPage({
  seasonId,
  presetId,
}: {
  seasonId: Id<"pvpSeason">;
  presetId?: Id<"pvpEnemyPreset">;
}) {
  const t = useTranslations();

  const teamsResult = useQuery(api.pvp.getEnemyPresetTeams, {
    seasonId,
    presetId,
  });

  const seasonResult = usePVPSeasonDefaults();

  const createTeam = useMutation(api.pvp.createEnemyTeam);
  const updateTeam = useMutation(api.pvp.updateEnemyTeam);

  const { studentMap } = useStudents();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<Id<"pvpEnemyTeam">>();

  const [team, setTeam] = useState<PVPFormationStudentItem[]>(emptyTeam);

  const [matchType, setMatchType] = useState<PVPFormationPresetType>("both");
  const [teamFilter, setTeamFilter] = useState<PVPFormationPresetType>("both");

  useEffect(() => {
    try {
      const saved = teamFilterStorage.get();

      if (isPresetType(saved)) {
        setTeamFilter(saved);
      }
    } catch {
      // localStorage is blocked or holds invalid JSON: keep the default filter
    }
  }, []);

  function handleTeamFilterChange(value: string) {
    if (!isPresetType(value)) {
      return;
    }

    setTeamFilter(value);

    try {
      teamFilterStorage.set(value);
    } catch {
      // localStorage is blocked: the filter just isn't remembered
    }
  }

  function openTeamDialog(item?: PVPEnemyTeam) {
    setEditingTeamId(item?.manualTeamId as Id<"pvpEnemyTeam"> | undefined);
    setMatchType(item?.roles ?? "both");

    setTeam(
      item
        ? item.team.map((slot) => toFormationItem(slot, studentMap))
        : emptyTeam(),
    );

    setDialogOpen(true);
  }

  async function saveTeam() {
    if (!teamsResult) {
      return;
    }

    const persisted = team.map(toFormationRecord);

    if (editingTeamId) {
      await updateTeam({
        teamId: editingTeamId,
        team: persisted,
        matchType,
      });
    } else {
      await createTeam({
        seasonId,
        enemyPresetId: presetId,
        team: persisted,
        matchType,
      });
    }

    track("pvp_enemy_team_saved", {
      is_new: !editingTeamId,
      match_type: matchType,
      student_count: persisted.filter((slot) => slot.studentId).length,
    });

    setDialogOpen(false);
  }

  if (!teamsResult) {
    return <MessageBox>{t("tools.pvp.presets.loadingTeams")}</MessageBox>;
  }

  const filteredTeams: PVPEnemyTeamCardProps["team"][] =
    teamsResult.teams.filter(
      (knownTeam) =>
        teamFilter === "both" || hasRole(knownTeam.roles, teamFilter),
    );

  return (
    <PVPBreadcrumbs
      seasonName={seasonResult?.season?.name}
      opponentName={
        teamsResult.preset?.opponentName ||
        teamsResult.preset?.name ||
        t("tools.pvp.presets.anonymous")
      }
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/pvp/${seasonId}/presets/opponents`}>
              <ChevronLeftIcon />
            </Link>
          </Button>

          <h1 className="text-xl font-bold">
            {t("tools.pvp.presets.teamsUsedBy", {
              name:
                teamsResult.preset?.name ?? t("tools.pvp.presets.anonymous"),
            })}
          </h1>

          <div className="ml-auto flex gap-2">
            <Button variant="outline" asChild>
              <Link
                href={`/pvp/${seasonId}/presets/opponents/${presetId ?? "anonymous"}/history`}
              >
                {t("tools.pvp.presets.battleHistory")}
              </Link>
            </Button>

            <Button onClick={() => openTeamDialog()}>
              {t("tools.pvp.presets.addTeam")}
            </Button>
          </div>
        </div>

        <div className="flex w-full max-w-sm items-center gap-3">
          <Label htmlFor="enemy-formation-type-filter">
            {t("tools.pvp.presets.filterFormationType")}
          </Label>

          <Select value={teamFilter} onValueChange={handleTeamFilterChange}>
            <SelectTrigger id="enemy-formation-type-filter" className="flex-1">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="both">
                {t("tools.pvp.presets.both")}
              </SelectItem>

              <SelectItem value="attack">
                {t("tools.pvp.presets.attack")}
              </SelectItem>

              <SelectItem value="defense">
                {t("tools.pvp.presets.defense")}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {filteredTeams.length === 0 ? (
          <EmptyNotice>
            {t(
              teamsResult.teams.length === 0
                ? "tools.pvp.presets.noTeams"
                : "tools.pvp.presets.noTeamsForFilter",
            )}
          </EmptyNotice>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredTeams.map((knownTeam) => (
              <PVPEnemyTeamCard
                key={knownTeam.teamKey}
                team={knownTeam}
                seasonNumber={seasonResult?.season?.seasonNumber}
                onEdit={() => openTeamDialog(knownTeam)}
              />
            ))}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingTeamId
                  ? t("tools.pvp.presets.editTeam")
                  : t("tools.pvp.presets.addTeam")}
              </DialogTitle>
            </DialogHeader>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <Label>{t("tools.pvp.presets.formationType")}</Label>

                <Select
                  value={matchType}
                  onValueChange={(value) =>
                    setMatchType(value as PVPFormationPresetType)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="attack">
                      {t("tools.pvp.presets.attack")}
                    </SelectItem>

                    <SelectItem value="defense">
                      {t("tools.pvp.presets.defense")}
                    </SelectItem>

                    <SelectItem value="both">
                      {t("tools.pvp.presets.both")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <PVPMatchFormationEditor
                formation={team}
                onMove={(from, to) =>
                  setTeam((current) => moveSlot(current, from, to))
                }
                onUpdate={(index, value) =>
                  setTeam((current) =>
                    current.map((slot, slotIndex) =>
                      slotIndex === index
                        ? {
                            ...slot,
                            ...value,
                          }
                        : slot,
                    ),
                  )
                }
                showDamage={false}
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                {t("tools.pvp.presets.cancel")}
              </Button>

              <Button
                disabled={!team.some((slot) => slot.student)}
                onClick={() => void saveTeam()}
              >
                {t("tools.pvp.presets.saveChanges")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PVPBreadcrumbs>
  );
}
