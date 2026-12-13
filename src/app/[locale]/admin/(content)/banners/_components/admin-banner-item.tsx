"use client";

import { useDraggable } from "@dnd-kit/core";
import { GripVerticalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { BannerDialog } from "@/app/[locale]/admin/(content)/banners/_components/banner-dialog";
import { deleteAdminBanner } from "@/app/[locale]/admin/(content)/banners/_lib/api";
import type { AdminBanner } from "@/app/[locale]/admin/(content)/banners/types";
import { StudentCard } from "@/components/common/student-card";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const COLLAPSED_STUDENT_COUNT = 3;

export type AdminBannerItemProps = {
  banner: AdminBanner;
  onUpdated: (banner: AdminBanner) => void;
  onDeleted: (id: string) => void;
};

export function AdminBannerItem({
  banner,
  onUpdated,
  onDeleted,
}: AdminBannerItemProps) {
  const t = useTranslations();

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({
      id: banner.id,
      data: {
        type: "banner",
        banner,
      },
    });

  const [expanded, setExpanded] = useState(false);

  const students = expanded
    ? banner.pickupStudents
    : banner.pickupStudents.slice(0, COLLAPSED_STUDENT_COUNT);

  const isFest =
    !banner.isSelectablePickup &&
    banner.pickupStudents.some((student) => student.isFestGlobal);

  async function handleDelete() {
    try {
      await deleteAdminBanner(banner.id);
      onDeleted(banner.id);
      toast.success(t("tools.admin.banners.toasts.deleteSuccess"));
    } catch (err) {
      console.error(err);

      toast.error(
        err instanceof Error
          ? err.message
          : t("tools.admin.banners.toasts.deleteFail"),
      );
    }
  }

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "relative overflow-hidden rounded-md border bg-card shadow-sm",
        isFest && "border-primary/75",
        isDragging && "opacity-40",
      )}
    >
      {isFest && (
        <div className="pointer-events-none absolute inset-y-0 left-2/5 w-4/5 -skew-x-[45deg] bg-gradient-to-r from-transparent via-primary/15 dark:via-primary/35 to-transparent" />
      )}

      <div className="relative flex items-center gap-1 border-b bg-muted/40 p-1 text-muted-foreground">
        <button
          type="button"
          ref={setActivatorNodeRef}
          className="touch-none cursor-grab active:cursor-grabbing rounded-sm p-2 hover:text-foreground"
          aria-label={t("tools.admin.banners.dragHandle")}
          {...listeners}
          {...attributes}
        >
          <GripVerticalIcon className="size-4" />
        </button>

        <div className="flex-1 text-center text-xs font-semibold wrap-anywhere">
          {banner.name}

          {banner.isSelectablePickup && (
            <div>{t("static.banners.item.selectablePickup")}</div>
          )}
        </div>

        <BannerDialog
          banner={banner}
          startDate={banner.startDate}
          endDate={banner.endDate}
          onSaved={onUpdated}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            title={t("tools.admin.banners.editBanner")}
          >
            <PencilIcon />
          </Button>
        </BannerDialog>

        <ConfirmDialog
          title={t("tools.admin.banners.delete.title")}
          description={t("tools.admin.banners.delete.description")}
          confirmText={t("tools.admin.banners.delete.confirm")}
          confirmVariant="destructive"
          onConfirm={handleDelete}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 hover:text-destructive"
            title={t("tools.admin.banners.delete.title")}
          >
            <Trash2Icon />
          </Button>
        </ConfirmDialog>
      </div>

      <div className="relative divide-y px-4">
        {students.map((student) => (
          <div key={student.id} className="flex items-center gap-4 py-3">
            <StudentCard
              student={student}
              style={{
                zoom: 0.65,
              }}
            />

            <div className="min-w-0">
              <div className="font-bold wrap-anywhere">{student.name}</div>

              <div className="mt-1 flex flex-wrap gap-1">
                <Badge variant="secondary">{student.rarity}★</Badge>

                {student.isFestGlobal && (
                  <Badge>{t("static.banners.item.fest")}</Badge>
                )}

                {student.isLimitedGlobal && (
                  <Badge>{t("static.banners.item.limited")}</Badge>
                )}

                {banner.freePulls > 0 && (
                  <Badge variant="outline">
                    {t("static.banners.item.freePulls", {
                      count: banner.freePulls,
                    })}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        ))}

        {banner.pickupStudents.length > COLLAPSED_STUDENT_COUNT && (
          <Button
            type="button"
            className="mb-3 w-full"
            size="sm"
            variant="secondary"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded
              ? t("tools.admin.banners.showFewerStudents")
              : t("tools.admin.banners.showAllStudents", {
                  count: banner.pickupStudents.length,
                })}
          </Button>
        )}
      </div>
    </div>
  );
}
