"use client";

import { useUser } from "@clerk/nextjs";
import { RefreshCwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import seedrandom from "seedrandom";
import { BirthdayCell } from "@/app/[locale]/(home)/_components/birthday-cell";
import { CountdownTimer } from "@/components/common/countdown-timer";
import { FlippableCard } from "@/components/common/flippable-card";
import { PlateLabel } from "@/components/common/plate-label";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useStudents } from "@/hooks/use-students";
import { Link } from "@/i18n/navigation";
import {
  daysUntilNextBirthday,
  extractBirthdayStudents,
} from "@/lib/birthdays";
import type { LayoutStudent } from "@/lib/data/layout-students";
import {
  currentClosestCafeBreakpointJST,
  currentClosestCafeHeadpatBreakpointJST,
  currentTimeJST,
  resetTimeForDateJST,
} from "@/lib/date";
import { buildStudentPortraitUrl } from "@/lib/url";

function getNextDailyReset(): Date {
  const tomorrow = currentTimeJST();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return resetTimeForDateJST(tomorrow);
}

function getNextCafeReset(): Date {
  const next = new Date(currentClosestCafeBreakpointJST());
  next.setHours(next.getHours() + 12);
  return next;
}

function getNextHeadpatReset(): Date {
  const next = new Date(currentClosestCafeHeadpatBreakpointJST());
  next.setHours(next.getHours() + 3);
  return next;
}

function Countdown({
  label,
  getTarget,
}: {
  label: string;
  getTarget: () => Date;
}) {
  const [target, setTarget] = useState<Date | null>(null);

  useEffect(() => {
    setTarget(getTarget());
  }, [
    getTarget,
  ]);

  return (
    <div className="flex items-center justify-between gap-4">
      <PlateLabel>{label}</PlateLabel>

      {target ? (
        <CountdownTimer
          targetTime={target}
          onComplete={() => setTarget(getTarget())}
          className="font-nexon-football-gothic text-3xl tabular-nums"
        />
      ) : (
        <span className="font-nexon-football-gothic text-3xl text-muted-foreground tabular-nums">
          --:--:--
        </span>
      )}
    </div>
  );
}

function seededStudentIndex(seed: string, count: number) {
  const rng = seedrandom(
    Buffer.from(seed, "utf-8").toString("base64").replace(/=/g, ""),
  );
  return Math.floor(rng() * count);
}

function StudentFace({
  student,
  caption,
  isOwn,
}: {
  student: LayoutStudent;
  caption: string;
  isOwn?: boolean;
}) {
  const t = useTranslations();

  return (
    <div className="relative flex h-full flex-col gap-3 overflow-hidden p-4">
      {isOwn && (
        <div className="pointer-events-none absolute top-0 bottom-0 left-1/3 w-2/3 -skew-x-[45deg] bg-gradient-to-r from-transparent via-sky-400/15 to-transparent dark:via-sky-400/25" />
      )}

      <PlateLabel className="relative">
        {t("tools.studentOfTheDay.title")}
      </PlateLabel>

      <Link
        href={`/students/${student.id}`}
        className="group relative flex items-center gap-4 self-start rounded-md"
      >
        <img
          src={buildStudentPortraitUrl(student)}
          alt=""
          className="size-20 shrink-0 rounded-full border-4 border-white object-cover shadow-md dark:border-white/80"
        />

        <div className="flex min-w-0 flex-col">
          <span className="text-xl font-bold leading-tight group-hover:underline">
            {student.name}
          </span>

          <span className="text-sm text-muted-foreground">{caption}</span>
        </div>
      </Link>
    </div>
  );
}

function StudentOfTheDay() {
  const t = useTranslations();

  const { students } = useStudents();

  const { user } = useUser();
  const currentUser = useCurrentUser();

  const [showOwn, setShowOwn] = useState(false);

  const dayTimestamp = useMemo(() => {
    const reset = resetTimeForDateJST(currentTimeJST());
    return Math.floor(reset.getTime() / 1000);
  }, []);

  const siteStudent =
    students[seededStudentIndex(dayTimestamp.toString(), students.length)];

  const ownStudent = user
    ? students[
        seededStudentIndex(`${user.id}-${dayTimestamp}`, students.length)
      ]
    : null;

  const userName = currentUser?.name ?? user?.username;

  if (!siteStudent) {
    return null;
  }

  const toggleLabel = showOwn
    ? t("tools.studentOfTheDay.viewGlobal")
    : t("tools.studentOfTheDay.viewYours");

  return (
    <>
      <FlippableCard
        isFlipped={showOwn && !!ownStudent}
        className="h-full"
        front={
          <StudentFace
            student={siteStudent}
            caption={t("tools.studentOfTheDay.siteWide")}
          />
        }
        back={
          ownStudent ? (
            <StudentFace
              student={ownStudent}
              caption={
                userName
                  ? t("tools.studentOfTheDay.userStudent", {
                      name: userName,
                    })
                  : t("tools.studentOfTheDay.yourStudent")
              }
              isOwn
            />
          ) : null
        }
      />

      {ownStudent && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-3 right-3 size-7"
                onClick={() => setShowOwn((value) => !value)}
                aria-label={toggleLabel}
              >
                <RefreshCwIcon />
              </Button>
            </TooltipTrigger>

            <TooltipContent>{toggleLabel}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </>
  );
}

function Birthdays() {
  const { students } = useStudents();
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    setToday(new Date());
  }, []);

  const rows = useMemo(
    () =>
      extractBirthdayStudents(
        students.filter((student) => student.baseVariantId === null),
      ),
    [
      students,
    ],
  );

  if (!today || rows.length === 0) {
    return null;
  }

  const daysAway = Math.min(
    ...rows.map((row) => daysUntilNextBirthday(row.month, row.day, today)),
  );

  const shown = rows.filter(
    (row) => daysUntilNextBirthday(row.month, row.day, today) === daysAway,
  );

  return <BirthdayCell rows={shown} daysAway={daysAway} />;
}

export function TodayBoard() {
  const t = useTranslations();

  return (
    <section
      aria-label={t("static.home.today.title")}
      className="grid grid-cols-1 overflow-hidden rounded-lg border bg-card md:grid-cols-2 lg:grid-cols-3"
    >
      <div className="flex flex-col justify-center gap-3 p-4 md:col-span-2 md:border-b lg:col-span-1 lg:border-r lg:border-b-0">
        <Countdown
          label={t("static.home.today.dailyReset")}
          getTarget={getNextDailyReset}
        />

        <Countdown
          label={t("static.home.today.cafeVisitors")}
          getTarget={getNextCafeReset}
        />

        <Countdown
          label={t("static.home.today.headpats")}
          getTarget={getNextHeadpatReset}
        />
      </div>

      <div className="relative border-t md:border-t-0 md:border-r">
        <StudentOfTheDay />
      </div>

      <div className="border-t p-4 md:border-t-0">
        <Birthdays />
      </div>
    </section>
  );
}
