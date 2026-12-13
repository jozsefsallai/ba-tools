"use client";

import { format } from "date-fns";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, useId, useState } from "react";
import { toast } from "sonner";
import {
  createAdminBanner,
  updateAdminBanner,
} from "@/app/[locale]/admin/(content)/banners/_lib/api";
import type { AdminBanner } from "@/app/[locale]/admin/(content)/banners/types";
import { StudentPicker } from "@/components/common/student-picker";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { calendarDateFromBannerTimestamp } from "@/lib/admin/game-banner-dates";
import type { LayoutStudent } from "@/lib/data/layout-students";

type BannerDialogProps = PropsWithChildren<{
  startDate: string;
  endDate: string;
  banner?: AdminBanner;
  onSaved: (banner: AdminBanner) => void;
}>;

export function BannerDialog({
  startDate,
  endDate,
  banner,
  onSaved,
  children,
}: BannerDialogProps) {
  const t = useTranslations();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [freePulls, setFreePulls] = useState(0);
  const [isSelectablePickup, setIsSelectablePickup] = useState(false);
  const [pickupStudents, setPickupStudents] = useState<LayoutStudent[]>([]);
  const [saving, setSaving] = useState(false);

  const id = useId();

  function handleOpenChange(next: boolean) {
    if (saving) {
      return;
    }

    if (next) {
      setName(banner?.name ?? "");
      setFreePulls(banner?.freePulls ?? 0);
      setIsSelectablePickup(banner?.isSelectablePickup ?? false);
      setPickupStudents(banner?.pickupStudents ?? []);
    }

    setOpen(next);
  }

  async function handleSave() {
    if (pickupStudents.length === 0) {
      toast.error(t("tools.admin.banners.toasts.needStudents"));
      return;
    }

    setSaving(true);

    try {
      const fields = {
        name: name.trim() || null,
        freePulls,
        isSelectablePickup,
        pickupStudentIds: pickupStudents.map((student) => student.id),
      };

      const saved = banner
        ? await updateAdminBanner(banner.id, fields)
        : await createAdminBanner({
            ...fields,
            startDate,
            endDate,
          });

      onSaved(saved);

      setOpen(false);

      toast.success(
        t(
          banner
            ? "tools.admin.banners.toasts.saveSuccess"
            : "tools.admin.banners.toasts.createSuccess",
        ),
      );
    } catch (err) {
      console.error(err);

      toast.error(
        err instanceof Error
          ? err.message
          : t(
              banner
                ? "tools.admin.banners.toasts.saveFail"
                : "tools.admin.banners.toasts.createFail",
            ),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t(
              banner
                ? "tools.admin.banners.editBanner"
                : "tools.admin.banners.newBanner.title",
            )}
          </DialogTitle>

          <DialogDescription>
            {format(calendarDateFromBannerTimestamp(startDate), "MMM d, yyyy")}{" "}
            – {format(calendarDateFromBannerTimestamp(endDate), "MMM d, yyyy")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-name`}>
              {t("tools.admin.banners.fields.name")}
            </Label>

            <Input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("tools.admin.banners.fields.namePlaceholder")}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-freePulls`}>
              {t("tools.admin.banners.fields.freePulls")}
            </Label>

            <Input
              id={`${id}-freePulls`}
              type="number"
              min={0}
              value={freePulls}
              onChange={(e) =>
                setFreePulls(Number.parseInt(e.target.value, 10) || 0)
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <Label htmlFor={id}>
              {t("tools.admin.banners.fields.selectablePickup")}
            </Label>

            <Switch
              id={id}
              checked={isSelectablePickup}
              onCheckedChange={setIsSelectablePickup}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t("tools.admin.banners.fields.pickupStudents")}</Label>

            <div className="flex flex-wrap gap-2">
              {pickupStudents.map((student) => (
                <Button
                  key={student.id}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setPickupStudents((prev) =>
                      prev.filter((s) => s.id !== student.id),
                    )
                  }
                >
                  {student.name}
                  <XIcon className="size-3" />
                </Button>
              ))}
            </div>

            <StudentPicker
              onStudentSelected={(student) => {
                setPickupStudents((prev) => {
                  if (prev.some((s) => s.id === student.id)) {
                    return prev;
                  }

                  return [
                    ...prev,
                    student,
                  ];
                });
              }}
            >
              <Button type="button" variant="outline" size="sm">
                {t("tools.admin.banners.fields.addStudent")}
              </Button>
            </StudentPicker>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || !pickupStudents.length}
          >
            {t(
              banner
                ? "tools.admin.banners.save"
                : "tools.admin.banners.newBanner.create",
            )}
          </Button>

          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={saving}>
              {t("common.dialogs.confirm.cancel")}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
