"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { usePVPEnemyPresetSearch } from "@/hooks/use-pvp-enemy-preset-search";
import { useStudents } from "@/hooks/use-students";
import { track } from "@/lib/analytics/posthog.client";
import { buildStudentPortraitUrl } from "@/lib/url";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

const PRESETS_PAGE_SIZE = 30;

type MergeCandidate = ReturnType<
  typeof usePVPEnemyPresetSearch
>["results"][number];

type MergeCandidateButtonProps = {
  preset: MergeCandidate;
  selected: boolean;
  disabled: boolean;
  onSelect(): void;
};

function MergeCandidateButton({
  preset,
  selected,
  disabled,
  onSelect,
}: MergeCandidateButtonProps) {
  const { studentMap } = useStudents();

  const rep = preset.opponentStudentRepId
    ? studentMap[preset.opponentStudentRepId]
    : undefined;

  return (
    <Button
      variant={selected ? "secondary" : "outline"}
      className="h-auto shrink-0 justify-start gap-3 py-2"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
    >
      {rep ? (
        <img
          src={buildStudentPortraitUrl(rep)}
          alt={rep.name}
          className="size-8 shrink-0 rounded-md object-cover"
        />
      ) : (
        <span className="size-8 shrink-0 rounded-md border border-dashed" />
      )}

      <span className="truncate">{preset.name}</span>
    </Button>
  );
}

export function PVPEnemyPresetMergeDialog({
  source,
  onClose,
}: {
  source: Pick<Doc<"pvpEnemyPreset">, "_id" | "seasonId" | "name">;
  onClose: () => void;
}) {
  const t = useTranslations();

  const merge = useMutation(api.pvp.mergeEnemyPresets);

  const [search, setSearch] = useState("");

  const [target, setTarget] = useState<{
    id: Id<"pvpEnemyPreset">;
    name: string;
  }>();

  const [isSaving, setIsSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const { results, repResults, status, loadMore } = usePVPEnemyPresetSearch(
    source.seasonId,
    search,
  );

  const candidates = results.filter((preset) => preset._id !== source._id);

  const repCandidates = repResults.filter(
    (preset) => preset._id !== source._id,
  );

  async function submit() {
    if (!target || isSaving) {
      return;
    }

    setIsSaving(true);
    setFailed(false);

    try {
      await merge({
        sourcePresetId: source._id,
        targetPresetId: target.id,
      });

      track("pvp_enemy_presets_merged");
      onClose();
    } catch {
      setFailed(true);
      setIsSaving(false);
    }
  }

  function candidateButton(preset: MergeCandidate) {
    return (
      <MergeCandidateButton
        key={preset._id}
        preset={preset}
        selected={target?.id === preset._id}
        disabled={isSaving}
        onSelect={() => {
          setTarget({
            id: preset._id,
            name: preset.name,
          });

          setFailed(false);
        }}
      />
    );
  }

  function candidateList() {
    if (status === "LoadingFirstPage") {
      return (
        <p className="text-sm text-muted-foreground">
          {t("tools.pvp.presets.loadingEnemies")}
        </p>
      );
    }

    if (candidates.length === 0 && repCandidates.length === 0) {
      return (
        <p className="text-sm text-muted-foreground">
          {t("tools.pvp.presets.noMergeTargets")}
        </p>
      );
    }

    return (
      <>
        {candidates.map(candidateButton)}

        {repCandidates.length > 0 && (
          <>
            <p className="pt-1 text-xs font-medium text-muted-foreground">
              {t("tools.pvp.presetPicker.studentRepMatches")}
            </p>

            {repCandidates.map(candidateButton)}
          </>
        )}
      </>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("tools.pvp.presets.mergeTitle", {
              name: source.name,
            })}
          </DialogTitle>

          <DialogDescription>
            {t("tools.pvp.presets.mergeDescription")}
          </DialogDescription>
        </DialogHeader>

        <Input
          aria-label={t("tools.pvp.presets.searchEnemies")}
          placeholder={t("tools.pvp.presets.searchEnemies")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          disabled={isSaving}
        />

        <div
          className="flex max-h-64 flex-col gap-2 overflow-y-auto"
          aria-busy={status === "LoadingFirstPage"}
        >
          {candidateList()}

          {(status === "CanLoadMore" || status === "LoadingMore") && (
            <Button
              variant="outline"
              disabled={isSaving || status === "LoadingMore"}
              onClick={() => loadMore(PRESETS_PAGE_SIZE)}
            >
              {t("tools.pvp.presets.loadMoreEnemies")}
            </Button>
          )}
        </div>

        {target && (
          <p className="text-sm">
            {t("tools.pvp.presets.mergeConfirmation", {
              source: source.name,
              target: target.name,
            })}
          </p>
        )}

        {failed && (
          <p role="alert" className="text-sm text-destructive">
            {t("tools.pvp.presets.mergeFailed")}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onClose}>
            {t("tools.pvp.presets.cancel")}
          </Button>

          <Button disabled={!target || isSaving} onClick={() => void submit()}>
            {isSaving
              ? t("tools.pvp.presets.merging")
              : t("tools.pvp.presets.merge")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
