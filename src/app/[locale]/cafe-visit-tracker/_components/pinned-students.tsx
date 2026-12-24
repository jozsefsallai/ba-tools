"use client";

import { useMutation } from "convex/react";
import { PinIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { toast } from "sonner";
import {
  useCafeAccount,
  useServerStudents,
} from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics/posthog.client";
import { MAX_PINNED_STUDENTS } from "@/lib/cafe-visits/cafes";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const NO_STUDENTS: string[] = [];

type PinButtonProps = {
  pinned: boolean;
  disabled: boolean;
  name: string;
  onToggle: (button: HTMLElement) => void;
};

type PinnedStudentsProps = {
  accountId: Id<"cafeAccount">;
  onPin: (studentId: string) => void;
  children: ReactNode;
};

export function usePinnedStudents(accountId: Id<"cafeAccount">) {
  const t = useTranslations();

  const account = useCafeAccount(accountId);

  const updateAccount = useMutation(
    api.cafeVisits.updateAccount,
  ).withOptimisticUpdate((store, args) => {
    const query = {
      accountId: args.accountId,
    };

    const current = store.getQuery(api.cafeVisits.getAccount, query);

    if (current) {
      store.setQuery(api.cafeVisits.getAccount, query, {
        ...current,
        pinnedStudentIds: args.pinnedStudentIds,
      });
    }
  });

  const pinnedIds = account?.pinnedStudentIds ?? NO_STUDENTS;

  async function togglePin(studentId: string) {
    const pinned = !pinnedIds.includes(studentId);

    const studentIds = pinned
      ? [
          ...pinnedIds,
          studentId,
        ]
      : pinnedIds.filter((id) => id !== studentId);

    try {
      await updateAccount({
        accountId,
        pinnedStudentIds: studentIds,
      });

      track("cafe_student_pinned", {
        pinned,
        count: studentIds.length,
      });
    } catch (error) {
      console.error(error);
      toast.error(t("tools.cafeVisitTracker.toasts.pinFailed"));
    }
  }

  return {
    pinnedIds,
    full: pinnedIds.length >= MAX_PINNED_STUDENTS,
    togglePin,
  };
}

export function PinButton({
  pinned,
  disabled,
  name,
  onToggle,
}: PinButtonProps) {
  const t = useTranslations();

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-pressed={pinned}
      aria-label={t("tools.cafeVisitTracker.pins.pinName", {
        name,
      })}
      disabled={disabled}
      onClick={(event) => onToggle(event.currentTarget)}
    >
      <PinIcon
        className={cn(pinned ? "fill-current" : "text-muted-foreground")}
      />
    </Button>
  );
}

export function PinnedStudents({
  accountId,
  onPin,
  children,
}: PinnedStudentsProps) {
  const t = useTranslations();

  const account = useCafeAccount(accountId);
  const students = useServerStudents(account?.gameServer ?? "JP");
  const { pinnedIds, full } = usePinnedStudents(accountId);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">
            {t("tools.cafeVisitTracker.pins.title")}
          </h2>

          <p className="text-sm text-muted-foreground">
            {full
              ? t("tools.cafeVisitTracker.pins.full", {
                  count: MAX_PINNED_STUDENTS,
                })
              : t("tools.cafeVisitTracker.pins.hint")}
          </p>
        </div>

        {!full && (
          <StudentPicker
            students={students.filter(
              (student) => !pinnedIds.includes(student.id),
            )}
            onStudentSelected={(student) => onPin(student.id)}
            placeholder={t("tools.cafeVisitTracker.searchStudent")}
          >
            <Button variant="outline" size="sm">
              <PlusIcon />
              {t("tools.cafeVisitTracker.pins.add")}
            </Button>
          </StudentPicker>
        )}
      </div>

      {children}
    </section>
  );
}
