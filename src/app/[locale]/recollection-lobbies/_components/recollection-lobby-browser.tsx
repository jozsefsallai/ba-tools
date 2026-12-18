"use client";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  GraduationCapIcon,
  ImagePlayIcon,
  SearchIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import bondIcon from "@/assets/images/bond.png";
import { MemorialLobbyLoader } from "@/components/memorial-lobby/memorial-lobby-loader";
import { MemorialLobbyTips } from "@/components/memorial-lobby/memorial-lobby-tips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStudents } from "@/hooks/use-students";
import { getPathname, Link, usePathname } from "@/i18n/navigation";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import { buildStudentPortraitUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

const COLUMNS_CLASS =
  "lg:grid-cols-[minmax(0,min(calc((100dvh_-_16.5rem)_*_4_/_3),calc(100%_-_20rem)))_minmax(0,1fr)]";

const PICKED_PATH_RE = /^\/recollection-lobbies\/([^/]+)$/;

type RecollectionLobbyBrowserProps = {
  unlockRanks: Record<string, number>;
};

type SelectedLobbyProps = {
  student: LayoutStudent;
  unlockRank: number;
  autoPlay: boolean;
  onStep: (offset: number) => void;
};

type StudentPickerGridProps = {
  students: LayoutStudent[];
  selectedId: string | undefined;
  onPick: (studentId: string) => void;
};

export function RecollectionLobbyBrowser({
  unlockRanks,
}: RecollectionLobbyBrowserProps) {
  const t = useTranslations();

  const locale = useLocale();

  const pathname = usePathname();
  const pickedId = pathname.match(PICKED_PATH_RE)?.[1];

  const { students } = useStudents();

  const [search, setSearch] = useState("");
  const [autoPlay, setAutoPlay] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);

  const withLobbies = useMemo(
    () => students.filter((student) => unlockRanks[student.id] !== undefined),
    [
      students,
      unlockRanks,
    ],
  );

  const shown = useMemo(() => {
    if (!search.trim()) {
      return withLobbies;
    }

    return orderStudentsByFuzzyNameQuery(withLobbies, search).ordered;
  }, [
    withLobbies,
    search,
  ]);

  const selected = withLobbies.find((student) => student.id === pickedId);

  const selectedIndex = selected ? withLobbies.indexOf(selected) : -1;

  function pick(studentId: string) {
    setAutoPlay(true);

    window.history.replaceState(
      null,
      "",
      getPathname({
        href: `/recollection-lobbies/${studentId}`,
        locale,
      }),
    );

    const stage = stageRef.current;

    if (!stage) {
      return;
    }

    const { top } = stage.getBoundingClientRect();

    if (top < 0 || top > window.innerHeight / 2) {
      stage.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }

  function step(offset: number) {
    const count = withLobbies.length;
    const next = withLobbies[(selectedIndex + offset + count) % count];

    if (next) {
      pick(next.id);
    }
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-6 lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)]",
        COLUMNS_CLASS,
      )}
    >
      <div
        ref={stageRef}
        className="flex scroll-mt-4 flex-col gap-3 lg:min-h-0 lg:overflow-y-auto"
      >
        {selected ? (
          <SelectedLobby
            student={selected}
            unlockRank={unlockRanks[selected.id]}
            autoPlay={autoPlay}
            onStep={step}
          />
        ) : (
          <div className="bg-muted/50 flex w-full flex-col items-center justify-center gap-3 rounded-lg border px-6 py-10 text-center lg:aspect-[4/3]">
            <ImagePlayIcon className="text-muted-foreground size-8" />

            <p className="text-muted-foreground max-w-xs text-sm">
              {t("tools.recollectionLobbies.pickStudent")}
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 lg:min-h-0">
        <MemorialLobbyTips />

        <div className="relative">
          <SearchIcon className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />

          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("tools.recollectionLobbies.search")}
            className="pl-8"
          />
        </div>

        <StudentPickerGrid
          students={shown}
          selectedId={selected?.id}
          onPick={pick}
        />
      </div>
    </div>
  );
}

function SelectedLobby({
  student,
  unlockRank,
  autoPlay,
  onStep,
}: SelectedLobbyProps) {
  const t = useTranslations();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={buildStudentPortraitUrl(student)}
            alt=""
            aria-hidden
            className="aspect-[404/456] w-11 shrink-0 rounded-md border object-cover"
          />

          <div className="flex min-w-0 flex-col">
            <h2 className="truncate text-lg font-bold">{student.name}</h2>

            <p className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
              <img src={bondIcon.src} alt="" aria-hidden className="size-4" />

              {t("tools.students.detail.fields.memorobiValue", {
                level: unlockRank,
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/students/${student.id}`}>
              <GraduationCapIcon />
              {t("tools.recollectionLobbies.studentPage")}
            </Link>
          </Button>

          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => onStep(-1)}
            aria-label={t("tools.recollectionLobbies.previous")}
          >
            <ChevronLeftIcon />
          </Button>

          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => onStep(1)}
            aria-label={t("tools.recollectionLobbies.next")}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>

      <MemorialLobbyLoader
        key={`${student.id}:${autoPlay}`}
        studentId={student.id}
        posterUrl={buildStudentPortraitUrl(student)}
        autoPlay={autoPlay}
        hideTips
      />
    </>
  );
}

function StudentPickerGrid({
  students,
  selectedId,
  onPick,
}: StudentPickerGridProps) {
  const t = useTranslations();

  if (students.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        {t("tools.recollectionLobbies.noResults")}
      </p>
    );
  }

  return (
    <ul className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2 lg:overflow-y-auto lg:p-0.5">
      {students.map((student) => {
        const selected = student.id === selectedId;

        return (
          <li key={student.id}>
            <button
              type="button"
              onClick={() => onPick(student.id)}
              aria-pressed={selected}
              title={student.name}
              className={cn(
                "flex w-full flex-col items-center gap-1 rounded-lg border p-1 text-center outline-none transition-colors",
                "hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-sky-400",
                selected && "border-sky-400 bg-sky-400/10 hover:bg-sky-400/15",
              )}
            >
              <img
                src={buildStudentPortraitUrl(student)}
                alt=""
                aria-hidden
                loading="lazy"
                decoding="async"
                className="bg-muted aspect-[404/456] w-full rounded-md object-cover"
              />

              <span className="w-full truncate text-xs">{student.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
