"use client";

import { CheckIcon, CopyIcon, LightbulbIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import type { InventoryManagementPreset } from "@/app/[locale]/inventory-management/_lib/presets";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { track } from "@/lib/analytics/posthog.client";

function useSharePreset(presetId: string) {
  const t = useTranslations();
  const [copied, setCopied] = useState(false);

  async function share() {
    if (copied) {
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set("preset", presetId);
    url.searchParams.delete("round");
    url.searchParams.delete("slot");

    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      toast.success(t("tools.inventoryManagement.toasts.presetShareCopied"));
      track("inventory_preset_link_copied", {
        preset_id: presetId,
      });
      setTimeout(() => setCopied(false), 2500);
    } catch (error) {
      console.error(error);
      toast.error(t("tools.inventoryManagement.toasts.presetShareFailed"));
    }
  }

  return {
    copied,
    share,
  };
}

function RecommendedPresetRow({
  preset,
  onApply,
}: {
  preset: InventoryManagementPreset;
  onApply: () => void;
}) {
  const t = useTranslations();
  const { copied, share } = useSharePreset(preset.id);
  const shareLabel = copied
    ? t("tools.inventoryManagement.recommendedPreset.copied")
    : t("tools.inventoryManagement.recommendedPreset.share");

  return (
    <li className="flex min-w-0 flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:py-2.5 sm:items-center sm:gap-4">
      <p className="min-w-0 flex-1 text-pretty break-words font-semibold leading-snug">
        {preset.name}
      </p>

      <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
        <Button size="sm" className="flex-1 sm:flex-none" onClick={onApply}>
          <CheckIcon />
          {t("tools.inventoryManagement.recommendedPreset.apply")}
        </Button>

        <Button
          size="icon-sm"
          variant="outline"
          onClick={share}
          disabled={copied}
          aria-label={shareLabel}
          title={shareLabel}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </div>
    </li>
  );
}

function SingleRecommendedPresetActions({
  preset,
  onApply,
}: {
  preset: InventoryManagementPreset;
  onApply: () => void;
}) {
  const t = useTranslations();
  const { copied, share } = useSharePreset(preset.id);

  return (
    <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
      <Button className="min-w-0 w-full" onClick={onApply}>
        <CheckIcon />
        {t("tools.inventoryManagement.recommendedPreset.apply")}
      </Button>

      <Button
        className="min-w-0 w-full"
        variant="outline"
        onClick={share}
        disabled={copied}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied
          ? t("tools.inventoryManagement.recommendedPreset.copied")
          : t("tools.inventoryManagement.recommendedPreset.share")}
      </Button>
    </div>
  );
}

export function RecommendedPresetCard({
  presets,
  onApply,
}: {
  presets: InventoryManagementPreset[];
  onApply: (preset: InventoryManagementPreset) => void;
}) {
  const t = useTranslations();
  const single = presets.length === 1 ? presets[0] : null;

  return (
    <Card className="relative min-w-0 w-full max-w-[min(42rem,calc(100vw-2rem))] overflow-hidden border-blue-500/25 bg-blue-500/[0.04] py-0 shadow-sm">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-16 size-40 rounded-full bg-blue-500/10 blur-2xl"
      />

      <CardContent className="relative flex flex-col gap-4 p-5">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <LightbulbIcon className="size-5" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
              {single
                ? t("tools.inventoryManagement.recommendedPreset.title")
                : t(
                    "tools.inventoryManagement.recommendedPreset.titleMultiple",
                  )}
            </p>

            {single && (
              <p className="mt-1 truncate font-semibold">{single.name}</p>
            )}

            <p className="mt-1 text-sm leading-5 text-muted-foreground">
              {single
                ? t("tools.inventoryManagement.recommendedPreset.description")
                : t(
                    "tools.inventoryManagement.recommendedPreset.descriptionMultiple",
                  )}
            </p>
          </div>
        </div>

        {single ? (
          <SingleRecommendedPresetActions
            preset={single}
            onApply={() => onApply(single)}
          />
        ) : (
          <ul className="flex flex-col divide-y divide-blue-500/15 border-t border-blue-500/15 pt-3 sm:pt-2.5">
            {presets.map((preset) => (
              <RecommendedPresetRow
                key={preset.id}
                preset={preset}
                onApply={() => onApply(preset)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
