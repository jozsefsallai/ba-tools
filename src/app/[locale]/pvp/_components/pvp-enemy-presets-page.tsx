"use client";

import { useMutation } from "convex/react";
import {
  ChevronLeftIcon,
  LoaderCircleIcon,
  MoreHorizontalIcon,
  SearchIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PVPEnemyPresetMergeDialog } from "@/app/[locale]/pvp/_components/pvp-enemy-preset-merge-dialog";
import pvpAnon from "@/assets/images/pvp-anon.png";
import { EmptyCard } from "@/components/common/empty-card";
import { EmptyNotice } from "@/components/common/empty-state";
import { StudentCard } from "@/components/common/student-card";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { usePVPEnemyPresetSearch } from "@/hooks/use-pvp-enemy-preset-search";
import { useStudents } from "@/hooks/use-students";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

const PRESETS_PAGE_SIZE = 30;

type EnemyPreset = Doc<"pvpEnemyPreset">;

type EnemyPresetCardProps = {
  seasonId: Id<"pvpSeason">;
  preset: EnemyPreset;
  onMerge(): void;
  onAnonymize(): void;
  onDelete(): void;
};

function EnemyPresetCard({
  seasonId,
  preset,
  onMerge,
  onAnonymize,
  onDelete,
}: EnemyPresetCardProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const rep = preset.opponentStudentRepId
    ? studentMap[preset.opponentStudentRepId]
    : undefined;

  return (
    <article className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className="shrink-0 px-2"
          style={{
            zoom: 0.65,
          }}
        >
          {rep ? (
            <StudentCard student={rep} noDisplayRole noAttackTypeStyling />
          ) : (
            <EmptyCard label="" />
          )}
        </div>

        <h2 className="truncate font-semibold">{preset.name}</h2>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild>
          <Link href={`/pvp/${seasonId}/presets/opponents/${preset._id}/teams`}>
            {t("tools.pvp.presets.teams")}
          </Link>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t("tools.pvp.presets.actions")}
            >
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link href={`/pvp/${seasonId}/presets/opponents/${preset._id}`}>
                  {t("tools.pvp.presets.edit")}
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem onSelect={onMerge}>
                {t("tools.pvp.presets.mergeWith")}
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onSelect={onAnonymize}>
                {t("tools.pvp.presets.anonymize")}
              </DropdownMenuItem>

              <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                {t("tools.pvp.presets.delete")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}

export function PVPEnemyPresetsPage({
  seasonId,
}: {
  seasonId: Id<"pvpSeason">;
}) {
  const t = useTranslations();

  const remove = useMutation(api.pvp.deleteEnemyPreset);
  const anonymize = useMutation(api.pvp.anonymizeEnemyPreset);

  const [search, setSearch] = useState("");
  const [mergeSource, setMergeSource] = useState<EnemyPreset>();
  const [deleteSource, setDeleteSource] = useState<EnemyPreset>();
  const [anonymizeSource, setAnonymizeSource] = useState<EnemyPreset>();

  const [isAnonymizing, setIsAnonymizing] = useState(false);
  const [anonymizeFailed, setAnonymizeFailed] = useState(false);

  const {
    results: presets,
    repResults: repPresets,
    status,
    loadMore,
  } = usePVPEnemyPresetSearch(seasonId, search);

  async function handleAnonymize() {
    if (!anonymizeSource || isAnonymizing) {
      return;
    }

    setIsAnonymizing(true);
    setAnonymizeFailed(false);

    try {
      await anonymize({
        presetId: anonymizeSource._id,
      });

      track("pvp_enemy_preset_anonymized");
      setAnonymizeSource(undefined);
    } catch {
      setAnonymizeFailed(true);
    } finally {
      setIsAnonymizing(false);
    }
  }

  function presetCard(preset: EnemyPreset) {
    return (
      <EnemyPresetCard
        key={preset._id}
        seasonId={seasonId}
        preset={preset}
        onMerge={() => setMergeSource(preset)}
        onAnonymize={() => {
          setAnonymizeSource(preset);
          setAnonymizeFailed(false);
        }}
        onDelete={() => setDeleteSource(preset)}
      />
    );
  }

  function presetList() {
    if (status === "LoadingFirstPage") {
      return (
        <div className="rounded-lg border p-6 text-sm text-muted-foreground">
          {t("tools.pvp.presets.loadingEnemies")}
        </div>
      );
    }

    if (
      presets.length === 0 &&
      repPresets.length === 0 &&
      status === "Exhausted"
    ) {
      return <EmptyNotice>{t("tools.pvp.presets.noEnemies")}</EmptyNotice>;
    }

    return (
      <>
        {presets.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-2">
            {presets.map(presetCard)}
          </div>
        )}

        {repPresets.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-muted-foreground">
              {t("tools.pvp.presetPicker.studentRepMatches")}
            </h2>

            <div className="grid gap-4 lg:grid-cols-2">
              {repPresets.map(presetCard)}
            </div>
          </section>
        )}
      </>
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
            {t("tools.pvp.presets.enemyTitle")}
          </h1>
        </div>

        <Button asChild>
          <Link href={`/pvp/${seasonId}/presets/opponents/new`}>
            {t("tools.pvp.presets.createEnemy")}
          </Link>
        </Button>
      </div>

      <div className="relative max-w-md">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />

        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("tools.pvp.presets.searchEnemies")}
          className="pl-9"
        />
      </div>

      <article className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={pvpAnon.src}
            alt=""
            width={pvpAnon.width}
            height={pvpAnon.height}
            className="h-14 w-auto shrink-0 object-contain"
          />

          <h2 className="truncate font-semibold">
            {t("tools.pvp.presets.anonymous")}
          </h2>
        </div>

        <div className="flex gap-2">
          <Button size="sm" variant="outline" asChild>
            <Link href={`/pvp/${seasonId}/presets/opponents/anonymous/teams`}>
              {t("tools.pvp.presets.teams")}
            </Link>
          </Button>

          <Button size="sm" variant="outline" asChild>
            <Link href={`/pvp/${seasonId}/presets/opponents/anonymous/history`}>
              {t("tools.pvp.presets.battleHistory")}
            </Link>
          </Button>
        </div>
      </article>

      {presetList()}

      <Dialog
        open={!!anonymizeSource}
        onOpenChange={(open) => {
          if (!open && !isAnonymizing) {
            setAnonymizeSource(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("tools.pvp.presets.anonymizeTitle", {
                name: anonymizeSource?.name ?? "",
              })}
            </DialogTitle>

            <DialogDescription>
              {t("tools.pvp.presets.anonymizeDescription")}
            </DialogDescription>
          </DialogHeader>

          {anonymizeFailed && (
            <p role="alert" className="text-sm text-destructive">
              {t("tools.pvp.presets.anonymizeFailed")}
            </p>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isAnonymizing}
              onClick={() => setAnonymizeSource(undefined)}
            >
              {t("tools.pvp.presets.cancel")}
            </Button>

            <Button
              variant="destructive"
              disabled={isAnonymizing}
              onClick={() => void handleAnonymize()}
            >
              {isAnonymizing
                ? t("tools.pvp.presets.anonymizing")
                : t("tools.pvp.presets.anonymize")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {deleteSource && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleteSource(undefined)}
          title={t("tools.pvp.presets.deleteEnemyTitle")}
          description={t("tools.pvp.presets.deleteEnemyDescription")}
          confirmVariant="destructive"
          onConfirm={() =>
            remove({
              presetId: deleteSource._id,
            }).then(() => track("pvp_enemy_preset_deleted"))
          }
        />
      )}

      {mergeSource && (
        <PVPEnemyPresetMergeDialog
          source={mergeSource}
          onClose={() => setMergeSource(undefined)}
        />
      )}

      {status === "CanLoadMore" && (
        <Button variant="outline" onClick={() => loadMore(PRESETS_PAGE_SIZE)}>
          {t("tools.pvp.presets.loadMoreEnemies")}
        </Button>
      )}

      {status === "LoadingMore" && (
        <Button variant="outline" disabled>
          <LoaderCircleIcon className="animate-spin" />
          {t("common.loadingMore")}
        </Button>
      )}
    </div>
  );
}
