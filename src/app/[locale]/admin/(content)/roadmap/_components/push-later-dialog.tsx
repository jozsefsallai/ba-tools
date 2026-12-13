"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  type RoadmapLabels,
  useRoadmapLabels,
} from "@/components/roadmap/use-roadmap-labels";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DAY_MS } from "@/lib/roadmap/constants";
import type { EditableRoadmapItem } from "@/lib/roadmap/types";

const HOUR_MS = 3_600_000;

export type PushPrompt = {
  item: EditableRoadmapItem;
  offsetMs: number;
  categoryItems: EditableRoadmapItem[];
  subtype: {
    label: string;
    items: EditableRoadmapItem[];
  } | null;
};

type PushLaterDialogProps = {
  prompt: PushPrompt | null;
  onConfirm: (items: EditableRoadmapItem[]) => Promise<void>;
  onClose: () => void;
};

// Whole days read as a duration, anything else in hours.
function formatOffset(offsetMs: number, labels: RoadmapLabels) {
  const sign = offsetMs > 0 ? "+" : "−";
  const days = offsetMs / DAY_MS;

  if (Number.isInteger(days)) {
    return `${sign}${labels.t("static.roadmap.duration", {
      count: Math.abs(days),
    })}`;
  }

  return `${sign}${Math.round(Math.abs(offsetMs) / HOUR_MS)}h`;
}

export function PushLaterDialog({
  prompt,
  onConfirm,
  onClose,
}: PushLaterDialogProps) {
  const t = useTranslations();

  const labels = useRoadmapLabels();

  const [busy, setBusy] = useState(false);

  if (!prompt) {
    return null;
  }

  async function confirm(items: EditableRoadmapItem[]) {
    setBusy(true);

    await onConfirm(items);

    setBusy(false);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {prompt.offsetMs > 0
              ? t("tools.admin.roadmap.push.titleLater")
              : t("tools.admin.roadmap.push.titleEarlier")}
          </DialogTitle>

          <DialogDescription>
            {t.rich("tools.admin.roadmap.push.description", {
              strong: (chunks) => <strong>{chunks}</strong>,
              name: labels.fullTitle(prompt.item),
              offset: formatOffset(prompt.offsetMs, labels),
            })}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex-col sm:flex-col gap-2">
          {prompt.subtype && (
            <Button
              disabled={busy}
              onClick={() => confirm(prompt.subtype?.items ?? [])}
            >
              {t("tools.admin.roadmap.push.subtype", {
                count: prompt.subtype.items.length,
                subtype: prompt.subtype.label,
              })}
            </Button>
          )}

          <Button
            disabled={busy}
            variant={prompt.subtype ? "secondary" : "default"}
            onClick={() => confirm(prompt.categoryItems)}
          >
            {t("tools.admin.roadmap.push.category", {
              count: prompt.categoryItems.length,
              category: labels.category(prompt.item.kind),
            })}
          </Button>

          <Button disabled={busy} variant="outline" onClick={onClose}>
            {t("tools.admin.roadmap.push.onlyThis")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
