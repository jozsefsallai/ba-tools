"use client";

import { ChevronDownIcon, ChevronRightIcon, ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { StudentSpriteCarousel } from "@/app/[locale]/students/[id]/_components/student-sprite-carousel";
import { Storage } from "@/lib/storage";

const COLLAPSED_STORAGE = new Storage<boolean>("student-sprites-collapsed");

type StudentSpriteCollapsibleProps = {
  studentId: string;
  name: string;
  fallbackSrc: string;
};

function readCollapsed() {
  try {
    return COLLAPSED_STORAGE.get() === true;
  } catch {
    return false;
  }
}

function saveCollapsed(collapsed: boolean) {
  try {
    COLLAPSED_STORAGE.set(collapsed);
  } catch {
    // The panel just opens expanded next time
  }
}

export function StudentSpriteCollapsible({
  studentId,
  name,
  fallbackSrc,
}: StudentSpriteCollapsibleProps) {
  const t = useTranslations();

  const [collapsed, setCollapsed] = useState(false);

  const expandButtonRef = useRef<HTMLButtonElement>(null);

  const focusExpandRef = useRef(false);

  useEffect(() => {
    setCollapsed(readCollapsed());
  }, []);

  useEffect(() => {
    if (collapsed && focusExpandRef.current) {
      focusExpandRef.current = false;
      expandButtonRef.current?.focus();
    }
  }, [
    collapsed,
  ]);

  function changeCollapsed(next: boolean) {
    focusExpandRef.current = next;
    setCollapsed(next);
    saveCollapsed(next);
  }

  if (!collapsed) {
    return (
      <StudentSpriteCarousel
        studentId={studentId}
        name={name}
        fallbackSrc={fallbackSrc}
        onCollapse={() => changeCollapsed(true)}
      />
    );
  }

  return (
    <button
      ref={expandButtonRef}
      type="button"
      data-sprites-collapsed
      aria-expanded={false}
      onClick={() => changeCollapsed(false)}
      className="bg-card hover:bg-muted/50 animate-in fade-in flex w-full items-center gap-2 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors duration-300 lg:sticky lg:top-16 lg:h-[calc(100svh-5rem)] lg:w-12 lg:flex-col lg:px-0 lg:py-4"
    >
      <ImageIcon className="size-4 shrink-0 text-sky-500" />

      <span className="flex-1 lg:[writing-mode:vertical-rl]">
        {t("tools.students.detail.sprite.expand")}
      </span>

      <ChevronDownIcon className="text-muted-foreground size-4 shrink-0 lg:hidden" />
      <ChevronRightIcon className="text-muted-foreground hidden size-4 shrink-0 lg:block" />
    </button>
  );
}
