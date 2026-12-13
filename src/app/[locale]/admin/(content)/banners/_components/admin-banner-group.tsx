"use client";

import { useDroppable } from "@dnd-kit/core";
import { addDays } from "date-fns";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { AdminBannerItem } from "@/app/[locale]/admin/(content)/banners/_components/admin-banner-item";
import { BannerDialog } from "@/app/[locale]/admin/(content)/banners/_components/banner-dialog";
import { DatePickerButton } from "@/app/[locale]/admin/(content)/banners/_components/date-picker-button";
import { updateAdminBannerGroup } from "@/app/[locale]/admin/(content)/banners/_lib/api";
import type { AdminBanner } from "@/app/[locale]/admin/(content)/banners/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  calendarDateFromBannerTimestamp,
  toBannerEndFromCalendar,
  toBannerStartFromCalendar,
} from "@/lib/admin/game-banner-dates";
import { cn } from "@/lib/utils";

export type AdminBannerGroupProps = {
  groupKey: string;
  startDate: string;
  endDate: string;
  banners: AdminBanner[];
  onBannerCreated: (banner: AdminBanner) => void;
  onBannerUpdated: (banner: AdminBanner) => void;
  onBannerDeleted: (id: string) => void;
  onGroupDatesUpdated: (
    oldKey: string,
    newStartDate: string,
    newEndDate: string,
  ) => void;
  onRemoveEmptyGroup: (key: string) => void;
};

export function AdminBannerGroup({
  groupKey,
  startDate,
  endDate,
  banners,
  onBannerCreated,
  onBannerUpdated,
  onBannerDeleted,
  onGroupDatesUpdated,
  onRemoveEmptyGroup,
}: AdminBannerGroupProps) {
  const t = useTranslations();
  const { setNodeRef, isOver } = useDroppable({
    id: groupKey,
    data: {
      type: "group",
      startDate,
      endDate,
    },
  });

  const [savingDates, setSavingDates] = useState(false);

  const startMs = new Date(startDate).getTime();
  const endMs = new Date(endDate).getTime();

  const distanceDaysVal = Math.ceil(
    (startMs - Date.now()) / (1000 * 60 * 60 * 24),
  );
  let distanceDays: string;
  if (distanceDaysVal > 1) {
    distanceDays = t("static.banners.group.inDays", {
      count: distanceDaysVal,
    });
  } else if (distanceDaysVal === 1) {
    distanceDays = t("static.banners.group.tomorrow");
  } else if (distanceDaysVal === 0) {
    distanceDays = t("static.banners.group.today");
  } else if (distanceDaysVal === -1) {
    distanceDays = t("static.banners.group.yesterday");
  } else {
    distanceDays = t("static.banners.group.daysAgo", {
      count: Math.abs(distanceDaysVal),
    });
  }

  const durationDays = Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24));
  const now = Date.now();
  const isCurrent = startMs <= now && now <= endMs;

  const forDaysRich = t.rich("static.banners.group.forDays", {
    strong: (chunks) => <strong>{chunks}</strong>,
    count: durationDays,
  });

  async function applyDateChange(nextStart: Date, nextEnd: Date) {
    const newStart = toBannerStartFromCalendar(nextStart);
    const newEnd = toBannerEndFromCalendar(nextEnd);

    if (newEnd <= newStart) {
      toast.error(t("tools.admin.banners.toasts.invalidDates"));
      return;
    }

    if (
      newStart.toISOString() === startDate &&
      newEnd.toISOString() === endDate
    ) {
      return;
    }

    if (banners.length === 0) {
      onGroupDatesUpdated(
        groupKey,
        newStart.toISOString(),
        newEnd.toISOString(),
      );
      return;
    }

    setSavingDates(true);
    try {
      const result = await updateAdminBannerGroup({
        oldStartDate: startDate,
        oldEndDate: endDate,
        newStartDate: newStart.toISOString(),
        newEndDate: newEnd.toISOString(),
      });
      onGroupDatesUpdated(groupKey, result.startDate, result.endDate);
      toast.success(t("tools.admin.banners.toasts.groupSaveSuccess"));
    } catch (err) {
      console.error(err);
      toast.error(
        err instanceof Error
          ? err.message
          : t("tools.admin.banners.toasts.groupSaveFail"),
      );
    } finally {
      setSavingDates(false);
    }
  }

  return (
    <div ref={setNodeRef} className="h-full">
      <Card
        className={cn("bg-card/60 transition-shadow h-full gap-4 py-4", {
          "ring-4 ring-yellow-400/40": isCurrent && !isOver,
          "ring-4 ring-primary/60 bg-primary/5": isOver,
        })}
      >
        <CardHeader className="px-4">
          <CardTitle className="flex flex-col gap-2">
            <div className="flex items-center gap-1 text-sm">
              <DatePickerButton
                className="flex-1 has-[>svg]:px-1 gap-1 text-xs @[18rem]/card-header:text-sm"
                label={t("tools.admin.banners.fields.startDate")}
                value={calendarDateFromBannerTimestamp(startDate)}
                disabled={savingDates}
                onChange={(date) =>
                  applyDateChange(date, addDays(date, durationDays))
                }
              />

              <span className="text-muted-foreground">–</span>

              <DatePickerButton
                className="flex-1 has-[>svg]:px-1 gap-1 text-xs @[18rem]/card-header:text-sm"
                label={t("tools.admin.banners.fields.endDate")}
                after={addDays(calendarDateFromBannerTimestamp(startDate), 1)}
                value={calendarDateFromBannerTimestamp(endDate)}
                disabled={savingDates}
                onChange={(date) =>
                  applyDateChange(
                    calendarDateFromBannerTimestamp(startDate),
                    date,
                  )
                }
              />
            </div>

            <div className="flex flex-wrap justify-between gap-1 text-xs font-normal text-muted-foreground">
              {isCurrent ? (
                <span className="font-bold text-yellow-700 dark:text-yellow-400">
                  {t(
                    banners.length === 1
                      ? "static.banners.group.currentBanner"
                      : "static.banners.group.currentBanners",
                  )}
                </span>
              ) : (
                <span>{distanceDays}</span>
              )}

              <span>
                {t(
                  banners.length === 1
                    ? "static.banners.group.bannerLasts"
                    : "static.banners.group.bannersLast",
                )}{" "}
                {forDaysRich}
              </span>
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="flex flex-col gap-3 px-4">
          {[
            ...banners,
          ]
            .sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime(),
            )
            .map((banner) => (
              <AdminBannerItem
                key={banner.id}
                banner={banner}
                onUpdated={onBannerUpdated}
                onDeleted={onBannerDeleted}
              />
            ))}

          <BannerDialog
            startDate={startDate}
            endDate={endDate}
            onSaved={onBannerCreated}
          >
            <Button
              type="button"
              id={`add-banner-${groupKey}`}
              disabled={savingDates}
              variant="outline"
              className="w-full border-dashed text-foreground hover:border-foreground/50 focus:ring-2 focus:ring-foreground/60"
            >
              <PlusIcon />
              {t("tools.admin.banners.addBanner")}
            </Button>
          </BannerDialog>

          {banners.length === 0 && (
            <div className="flex flex-col gap-2 items-center text-center text-sm text-muted-foreground">
              {t("tools.admin.banners.emptyGroup")}

              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onRemoveEmptyGroup(groupKey)}
              >
                <Trash2Icon />
                {t("tools.admin.banners.removeEmptyGroup")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
