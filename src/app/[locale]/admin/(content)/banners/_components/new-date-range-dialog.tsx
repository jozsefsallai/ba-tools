"use client";

import { addDays, differenceInCalendarDays } from "date-fns";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, useRef, useState } from "react";
import { toast } from "sonner";
import { DatePickerButton } from "@/app/[locale]/admin/(content)/banners/_components/date-picker-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  calendarDateFromBannerTimestamp,
  toBannerEndFromCalendar,
  toBannerStartFromCalendar,
} from "@/lib/admin/game-banner-dates";

const DEFAULT_DURATION_DAYS = 14;

export type NewDateRangeDialogProps = PropsWithChildren<{
  onCreate: (startDate: string, endDate: string) => string | undefined;
  latestEnd?: string;
}>;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function NewDateRangeDialog({
  latestEnd,
  onCreate,
  children,
}: NewDateRangeDialogProps) {
  const t = useTranslations();

  const [open, setOpen] = useState(false);

  const [startDate, setStartDate] = useState(() =>
    calendarDateFromBannerTimestamp(latestEnd ?? new Date()),
  );

  const [duration, setDuration] = useState(DEFAULT_DURATION_DAYS);

  const createdKey = useRef<string | undefined>(undefined);

  const endDate = addDays(startDate, duration);

  function handleCreate() {
    const start = toBannerStartFromCalendar(startDate);
    const end = toBannerEndFromCalendar(endDate);

    if (end <= start) {
      toast.error(t("tools.admin.banners.toasts.invalidDates"));
      return;
    }

    createdKey.current = onCreate(start.toISOString(), end.toISOString());

    if (createdKey.current) {
      setOpen(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      setStartDate(calendarDateFromBannerTimestamp(latestEnd ?? new Date()));
      setDuration(DEFAULT_DURATION_DAYS);
    }

    setOpen(next);
  }

  // Focuses the new group's "Add banner" button, so the next banner can be
  // added right away.
  function handleCloseAutoFocus(event: Event) {
    if (!createdKey.current) {
      return;
    }

    const button = document.getElementById(`add-banner-${createdKey.current}`);

    createdKey.current = undefined;

    if (!button) {
      return;
    }

    event.preventDefault();

    button.focus({
      preventScroll: true,
    });

    button.scrollIntoView({
      block: "center",
      behavior: prefersReducedMotion() ? "instant" : "smooth",
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent onCloseAutoFocus={handleCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>
            {t("tools.admin.banners.newDateRange.title")}
          </DialogTitle>

          <DialogDescription>
            {t("tools.admin.banners.newDateRange.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="range-start">
              {t("tools.admin.banners.fields.startDate")}
            </Label>

            <DatePickerButton
              id="range-start"
              value={startDate}
              onChange={setStartDate}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="range-end">
              {t("tools.admin.banners.fields.endDate")}
            </Label>

            <DatePickerButton
              id="range-end"
              after={addDays(startDate, 1)}
              value={endDate}
              onChange={(date) =>
                setDuration(differenceInCalendarDays(date, startDate))
              }
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" onClick={handleCreate}>
            {t("tools.admin.banners.newDateRange.create")}
          </Button>

          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t("common.dialogs.confirm.cancel")}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
