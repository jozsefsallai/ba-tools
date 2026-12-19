"use client";

import { useTranslations } from "next-intl";
import { type MouseEvent, useEffect, useState } from "react";
import {
  STUDENT_SECTIONS,
  type StudentSectionKey,
} from "@/app/[locale]/students/[id]/_lib/student-sections";
import {
  TabBar,
  tabClassName,
  tabListClassName,
} from "@/components/common/tab-bar";
import { cn } from "@/lib/utils";

const ACTIVE_OFFSET = 128;

type StudentSectionNavProps = {
  sections: StudentSectionKey[];
};

function findActiveSection(sections: StudentSectionKey[]) {
  const scrolledToBottom =
    window.innerHeight + window.scrollY >=
    document.documentElement.scrollHeight - 2;

  if (scrolledToBottom) {
    return sections.at(-1);
  }

  let active = sections[0];

  for (const section of sections) {
    const element = document.getElementById(STUDENT_SECTIONS[section].id);

    if (element && element.getBoundingClientRect().top <= ACTIVE_OFFSET) {
      active = section;
    }
  }

  return active;
}

export function StudentSectionNav({ sections }: StudentSectionNavProps) {
  const t = useTranslations();

  const [active, setActive] = useState<StudentSectionKey | undefined>();

  useEffect(() => {
    let frame = 0;

    function update() {
      frame = 0;
      setActive(findActiveSection(sections));
    }

    function scheduleUpdate() {
      if (!frame) {
        frame = requestAnimationFrame(update);
      }
    }

    update();

    window.addEventListener("scroll", scheduleUpdate, {
      passive: true,
    });

    window.addEventListener("resize", scheduleUpdate);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [
    sections,
  ]);

  function jumpTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
    const element = document.getElementById(id);

    if (!element) {
      return;
    }

    event.preventDefault();

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    element.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });

    window.history.replaceState(window.history.state, "", `#${id}`);
  }

  return (
    <nav
      aria-label={t("tools.students.detail.sectionNav")}
      className="bg-background sticky top-12 z-20"
    >
      <TabBar activeTab={active}>
        <div className={tabListClassName()}>
          {sections.map((section) => {
            const { id, icon: Icon } = STUDENT_SECTIONS[section];
            const isActive = section === active;

            return (
              <a
                key={section}
                href={`#${id}`}
                data-state={isActive ? "active" : undefined}
                aria-current={isActive ? "location" : undefined}
                onClick={(event) => jumpTo(event, id)}
                className={cn(
                  tabClassName(),
                  "inline-flex items-center gap-1.5",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {t(`tools.students.detail.sections.${section}`)}
              </a>
            );
          })}
        </div>
      </TabBar>
    </nav>
  );
}
