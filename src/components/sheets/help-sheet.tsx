"use client";

import { useTranslations } from "next-intl";
import type { PropsWithChildren } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import Bond from "@/how-to-use/bond.mdx";
import FormationDisplay from "@/how-to-use/formation-display.mdx";
import InventoryManagement from "@/how-to-use/inventory-management.mdx";
import RailoadPuzzleSolver from "@/how-to-use/railroad-puzzle-solver.mdx";
import ScenarioImageGenerator from "@/how-to-use/scenario-image-generator.mdx";
import TimelineVisualizer from "@/how-to-use/timeline-visualizer.mdx";

const HELP_DOCUMENTS = {
  "formation-display": {
    titleKey: "common.helpSheet.formationDisplay",
    Content: FormationDisplay,
  },
  "inventory-management": {
    titleKey: "common.helpSheet.inventoryManagement",
    Content: InventoryManagement,
  },
  bond: {
    titleKey: "common.helpSheet.bond",
    Content: Bond,
  },
  "scenario-image-generator": {
    titleKey: "common.helpSheet.scenarioImageGenerator",
    Content: ScenarioImageGenerator,
  },
  "timeline-visualizer": {
    titleKey: "common.helpSheet.timelineVisualizer",
    Content: TimelineVisualizer,
  },
  "railroad-puzzle-solver": {
    titleKey: "common.helpSheet.railroadPuzzleSolver",
    Content: RailoadPuzzleSolver,
  },
} as const;

export type HelpSheetProps = PropsWithChildren<{
  document: keyof typeof HELP_DOCUMENTS;
}>;

export function HelpSheet({ document, children }: HelpSheetProps) {
  const t = useTranslations();

  const { titleKey, Content } = HELP_DOCUMENTS[document];

  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>

      <SheetContent className="!max-w-full w-[400px] sm:w-[540px]">
        <SheetHeader>
          <SheetTitle>{t(titleKey)}</SheetTitle>
        </SheetHeader>

        <article className="prose dark:prose-invert p-4 pt-0 overflow-y-auto">
          <Content />
        </article>
      </SheetContent>
    </Sheet>
  );
}
