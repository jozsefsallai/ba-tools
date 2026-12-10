"use client";

import html2canvas from "html2canvas-pro";
import { PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import slugify from "slugify";
import { toast } from "sonner";
import { v4 as uuid } from "uuid";
import { FormationRowsReadonly } from "@/app/[locale]/formation-display/_components/formation-rows-readonly";
import { CopyTextTimelineButton } from "@/app/[locale]/timeline-visualizer/_components/copy-text-timeline-button";
import { TimelineDownloadButton } from "@/app/[locale]/timeline-visualizer/_components/timeline-download-button";
import {
  type TimelineItem,
  TimelinePreview,
} from "@/app/[locale]/timeline-visualizer/_components/timeline-preview";
import { ExportBackgroundControls } from "@/components/common/export-background-controls";
import { MarkdownRenderer } from "@/components/common/markdown-renderer";
import { MessageBox } from "@/components/common/message-box";
import { RaidSummary } from "@/components/raid/raid-summary";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { compositeCanvasBackground, trimTransparentPixels } from "@/lib/canvas";
import { useQueryWithStatus } from "@/lib/convex";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { encodePngWithItxt } from "@/lib/png-metadata";
import { prepareCdnImagesForScreenshot } from "@/lib/screenshot";
import { sleep } from "@/lib/sleep";
import {
  DEFAULT_EXPORT_BACKGROUND_COLOR,
  DEFAULT_EXPORT_BACKGROUND_OPACITY,
  DEFAULT_EXPORT_WITH_TRANSPARENT_BACKGROUND,
} from "@/lib/storage/timeline";
import {
  formationSourceToState,
  hasFormationSlots,
} from "@/lib/timeline-formation";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

export type TimelineViewProps = {
  id: string;
};

export function TimelineView({ id }: TimelineViewProps) {
  const t = useTranslations();
  const { students: allStudents } = useStudents();

  const containerRef = useRef<HTMLDivElement>(null);

  const [generationInProgress, setGenerationInProgress] = useState(false);
  const [scale, setScale] = useState(1);
  const [exportWithTransparentBackground, setExportWithTransparentBackground] =
    useState(DEFAULT_EXPORT_WITH_TRANSPARENT_BACKGROUND);
  const [exportBackgroundColor, setExportBackgroundColor] = useState(
    DEFAULT_EXPORT_BACKGROUND_COLOR,
  );
  const [exportBackgroundOpacity, setExportBackgroundOpacity] = useState(
    DEFAULT_EXPORT_BACKGROUND_OPACITY,
  );
  const [exportIncludeFormation, setExportIncludeFormation] = useState(true);

  const query = useQueryWithStatus(api.timeline.getById, {
    id: id as Id<"timeline">,
  });

  useEffect(() => {
    if (query.status !== "success") {
      return;
    }

    setExportWithTransparentBackground(
      query.data.exportWithTransparentBackground ??
        DEFAULT_EXPORT_WITH_TRANSPARENT_BACKGROUND,
    );
    setExportBackgroundColor(
      query.data.exportBackgroundColor ?? DEFAULT_EXPORT_BACKGROUND_COLOR,
    );
    setExportBackgroundOpacity(
      query.data.exportBackgroundOpacity ?? DEFAULT_EXPORT_BACKGROUND_OPACITY,
    );
    setExportIncludeFormation(query.data.exportIncludeFormation ?? true);
  }, [
    query.status,
    query.data?.exportWithTransparentBackground,
    query.data?.exportBackgroundColor,
    query.data?.exportBackgroundOpacity,
    query.data?.exportIncludeFormation,
  ]);

  const formation = useMemo(
    () =>
      query.data?.formation
        ? formationSourceToState(query.data.formation, allStudents)
        : null,
    [
      query.data?.formation,
      allStudents,
    ],
  );

  const items = useMemo<TimelineItem[]>(() => {
    if (!query.data) {
      return [];
    }

    const items: TimelineItem[] = [];

    for (const item of query.data.items) {
      if (item.type === "student") {
        const student = allStudents.find((s) => s.id === item.studentId);
        if (!student) {
          continue;
        }

        let target: LayoutStudent | undefined;
        if (item.targetId) {
          target = allStudents.find((s) => s.id === item.targetId);
        }

        const extraTargets = (item.extraTargetIds ?? []).map((id) =>
          allStudents.find((student) => student.id === id),
        );

        items.push({
          type: "student",
          id: uuid(),
          student,
          target,
          extraTargets,
          copy: item.copy,
          trigger: item.trigger,
          variantId: item.variantId,
          notes: item.notes,
          highlightColor: item.highlightColor,
        });
      } else {
        items.push({
          ...item,
          id: uuid(),
        });
      }
    }

    return items;
  }, [
    query.data,
  ]);

  async function getTimelineImage() {
    if (!containerRef.current || generationInProgress || !query.data) {
      return;
    }

    setGenerationInProgress(true);

    try {
      await sleep(50);

      const canvas = await html2canvas(containerRef.current, {
        scale,
        backgroundColor: null,
        useCORS: true,
        onclone: prepareCdnImagesForScreenshot,
      });

      let trimmedCanvas = trimTransparentPixels(canvas);

      if (!exportWithTransparentBackground) {
        trimmedCanvas = compositeCanvasBackground(
          trimmedCanvas,
          exportBackgroundColor,
          exportBackgroundOpacity,
        );
      }

      const trimmedName = (query.data.name ?? "").trim();
      const filename =
        trimmedName.length > 0
          ? slugify(trimmedName, {
              lower: true,
            })
          : "timeline";

      const timelineData = {
        items: query.data.items,
        scale,
        itemSpacing: query.data.itemSpacing,
        verticalSeparatorSize: query.data.verticalSeparatorSize,
        horizontalSeparatorSize: query.data.horizontalSeparatorSize,
        exportWithTransparentBackground,
        exportBackgroundColor,
        exportBackgroundOpacity,
        name: query.data.name ?? undefined,
        description: query.data.description ?? undefined,
        formation: query.data.formation,
        exportIncludeFormation,
        raid: query.data.raid,
        autoName: query.data.autoName,
      };

      const blob = await encodePngWithItxt(
        trimmedCanvas,
        "ba-tools:timeline",
        JSON.stringify(timelineData),
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${filename}.png`;
      link.click();
      URL.revokeObjectURL(url);

      track("timeline_image_exported", {
        source: "view",
        scale,
        transparent_background: exportWithTransparentBackground,
        include_formation: exportIncludeFormation,
        item_count: query.data.items.length,
        raid_type: query.data.raid?.type ?? null,
      });
    } catch (err) {
      console.error(err);
      track("timeline_image_export_failed", {
        source: "view",
      });
      toast.error(t("tools.timeline.exportFailed"));
    } finally {
      setGenerationInProgress(false);
    }
  }

  if (query.status === "pending") {
    return <MessageBox>{t("tools.timelineView.loadingTimeline")}</MessageBox>;
  }

  if (query.status === "error") {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t("tools.timelineView.failedToLoad")}
      </MessageBox>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex gap-2 justify-between">
            <h1 className="text-3xl font-bold">
              {query.data.name ?? t("common.untitledTimeline")}
            </h1>

            {query.data.isOwn && (
              <Button variant="outline" asChild>
                <Link href={`/timeline-visualizer?id=${id}`}>
                  <PencilIcon /> {t("tools.timelineView.editTimeline")}
                </Link>
              </Button>
            )}
          </div>

          {"user" in query.data && query.data.showCreator && (
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <span>{t("common.createdBy")}</span>

              <Avatar className="size-6">
                <AvatarFallback>
                  {(query.data.user.name ?? query.data.user.username)[0]}
                </AvatarFallback>

                <AvatarImage src={query.data.user.avatar} />
              </Avatar>

              <span className="font-bold">
                {query.data.user.name ??
                  query.data.user.username ??
                  t("common.unknownUser")}
              </span>
            </div>
          )}
        </div>

        {query.data.raid && <RaidSummary raid={query.data.raid} showDates />}

        {query.data.description && (
          <div className="prose prose-sm dark:prose-invert prose-p:my-1 prose-headings:mt-4 max-w-none">
            <MarkdownRenderer>{query.data.description}</MarkdownRenderer>
          </div>
        )}
      </div>

      {formation && hasFormationSlots(formation) && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">
            {t("tools.timeline.formation.title")}
          </h2>

          <div className="flex w-full justify-start max-md:overflow-x-auto">
            <div className="max-md:shrink-0 md:[zoom:0.8] max-md:[zoom:0.75]">
              <FormationRowsReadonly
                className="max-md:w-max max-md:max-w-none max-md:shrink-0"
                rows={formation.rows}
                type={formation.type}
                rowGap={formation.rowGap}
                displayOverline={formation.displayOverline}
                noDisplayRole={formation.noDisplayRole}
                groupsVertical={formation.groupsVertical}
              />
            </div>
          </div>
        </section>
      )}

      <TimelinePreview
        containerRef={containerRef}
        items={items}
        itemSpacing={query.data.itemSpacing}
        verticalSeparatorSize={query.data.verticalSeparatorSize}
        horizontalSeparatorSize={query.data.horizontalSeparatorSize}
        busy={generationInProgress}
        exportHeader={
          formation &&
          hasFormationSlots(formation) &&
          exportIncludeFormation ? (
            <FormationRowsReadonly
              className="w-max max-w-none"
              rows={formation.rows}
              type={formation.type}
              rowGap={formation.rowGap}
              displayOverline={formation.displayOverline}
              noDisplayRole={formation.noDisplayRole}
              groupsVertical={formation.groupsVertical}
            />
          ) : null
        }
      />

      <div className="flex flex-col gap-4 items-center">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <div className="flex items-center gap-2">
            <Label className="shrink-0">{t("common.scale")}</Label>

            <Select
              value={scale.toString()}
              onValueChange={(val) => setScale(Number.parseInt(val, 10))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="1">1x</SelectItem>
                <SelectItem value="2">2x</SelectItem>
                <SelectItem value="3">3x</SelectItem>
                <SelectItem value="4">4x</SelectItem>
                <SelectItem value="5">5x</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-4 items-center justify-center">
            <CopyTextTimelineButton items={items} />

            <TimelineDownloadButton
              label={t("common.downloadImage")}
              disabled={items.length === 0 || generationInProgress}
              onDownload={getTimelineImage}
              includeFormation={
                formation && hasFormationSlots(formation)
                  ? exportIncludeFormation
                  : undefined
              }
              onIncludeFormationChange={setExportIncludeFormation}
            />
          </div>
        </div>

        <ExportBackgroundControls
          idPrefix="tl-view-export-bg"
          transparentBackground={exportWithTransparentBackground}
          backgroundColor={exportBackgroundColor}
          backgroundOpacity={exportBackgroundOpacity}
          onTransparentBackgroundChange={setExportWithTransparentBackground}
          onBackgroundColorChange={setExportBackgroundColor}
          onBackgroundOpacityChange={setExportBackgroundOpacity}
          labels={{
            transparentBackground: t(
              "tools.timeline.tabs.appearance.exportWithTransparentBackground",
            ),
            backgroundColor: t(
              "tools.timeline.tabs.appearance.exportBackgroundColor",
            ),
            backgroundOpacity: t(
              "tools.timeline.tabs.appearance.exportBackgroundOpacity",
            ),
          }}
        />
      </div>
    </div>
  );
}
