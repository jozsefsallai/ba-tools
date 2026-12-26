"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { AdminAccess } from "@/app/maintenance/[locale]/_components/admin-access";
import { LocalePlate } from "@/app/maintenance/[locale]/_components/locale-plate";
import { ScenePlana } from "@/app/maintenance/[locale]/_components/scene-plana";
import { StoryDialogue } from "@/app/maintenance/[locale]/_components/story-dialogue";
import type { PlanaExpression } from "@/lib/plana-expressions";

const LINES = [
  {
    key: "common.maintenance.lines.arrival",
    expression: "idle",
  },
  {
    key: "common.maintenance.lines.noEstimate",
    expression: "worried",
  },
  {
    key: "common.maintenance.lines.waiting",
    expression: "slight_smile",
  },
  {
    key: "common.maintenance.lines.headpats",
    expression: "embarrassed",
  },
] as const satisfies {
  key: string;
  expression: PlanaExpression;
}[];

export function MaintenanceScene() {
  const t = useTranslations();

  const [lineIndex, setLineIndex] = useState(0);

  const line = LINES[lineIndex];

  function showNextLine() {
    setLineIndex((index) => (index + 1) % LINES.length);
  }

  // One spacing unit is a pixel of the game's 1920x1080 frame, so the whole
  // scene scales together. Portrait screens get a narrower frame.
  return (
    <main className="story-scene relative isolate flex min-h-svh flex-col justify-between overflow-hidden bg-[#d5e6f2] text-[#1d3247] dark:bg-[#1a2a3b] dark:text-[#eaf3fa]">
      <div
        aria-hidden
        className="absolute inset-y-0 left-1/4 -z-20 w-3/5 -skew-x-12 bg-[#e6f1f8] landscape:left-1/2 landscape:w-1/3 dark:bg-[#21354a]"
      />

      <ScenePlana expression={line.expression} />

      <header className="pointer-events-none flex flex-col gap-44">
        <div className="pointer-events-auto flex gap-10 self-end pt-25 pr-20">
          <LocalePlate />
          <AdminAccess />
        </div>

        <div className="pointer-events-auto flex flex-col gap-28 self-start px-44 landscape:pl-186">
          {/* The Nexon font is missing most kanji. */}
          <h1 className="font-nexon-football-gothic max-w-800 text-[length:--spacing(136)] leading-[0.95] font-bold tracking-tight italic [:lang(ja)_&]:text-[length:--spacing(112)] [:lang(ja)_&]:font-black [:lang(ja)_&]:[font-family:inherit]">
            {t("common.maintenance.title")}
          </h1>

          <p className="max-w-800 text-[length:--spacing(38)] leading-[1.4] text-pretty">
            {t("common.maintenance.description")}
          </p>
        </div>
      </header>

      <StoryDialogue
        affiliation={t("common.maintenance.affiliation")}
        name={t("common.maintenance.speaker")}
        nextLabel={t("common.maintenance.next")}
        text={t(line.key)}
        onNext={showNextLine}
      />
    </main>
  );
}
