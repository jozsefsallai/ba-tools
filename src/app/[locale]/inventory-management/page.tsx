import { HelpCircleIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { InventoryManagementSimulatorView } from "@/app/[locale]/inventory-management/_components/simulator-view";
import { HelpSheet } from "@/components/sheets/help-sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getCardMetadata } from "@/lib/og-metadata.server";

function recommendedPresetIds() {
  return (process.env.INVENTORY_MANAGEMENT_RECOMMENDED_PRESET_ID ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export async function generateMetadata() {
  return getCardMetadata("inventory-management", await getLocale());
}

export default async function InventoryManagementPage() {
  const t = await getTranslations();

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <div className="flex gap-2 items-center">
          <h1 className="text-xl font-bold">
            {t("tools.inventoryManagement.title")}
          </h1>

          <HelpSheet document="inventory-management">
            <Button variant="ghost">
              <HelpCircleIcon />
            </Button>
          </HelpSheet>
        </div>

        <p>{t("tools.inventoryManagement.description")}</p>

        <p className="text-muted-foreground">
          {t.rich("tools.inventoryManagement.notice", {
            strong: (children) => <strong>{children}</strong>,
          })}
        </p>
      </div>

      <Suspense>
        <InventoryManagementSimulatorView
          recommendedPresetIds={recommendedPresetIds()}
        />
      </Suspense>

      <Separator />

      <div className="flex flex-col xl:flex-row gap-4 max-w-350 mx-auto">
        <div className="flex-1 flex flex-col gap-4">
          <h2 className="text-lg font-bold">How To Use</h2>

          <div className="prose dark:prose-invert max-w-full">
            <ol>
              <li>Select the event and round from the preset.</li>

              <li>
                The board shows each cell's chance of hiding part of an item,
                and outlines the most likely one.
              </li>

              <li>
                Go into the game and uncover the tile with the highest
                probability. You can uncover more, but I recommend you only do
                one to minimize the risk of using currency on false positives.
              </li>

              <li>
                If you see part of an item, carefully uncover the tiles around
                it too.
              </li>

              <li>
                Copy what you found onto the board: click the tiles that were
                empty (or drag across several), and place any item you uncovered
                by picking it below the board and clicking where it is. Your
                board on the tool should always match the in-game board. Made a
                mistake? Undo it.
              </li>

              <li>
                Rinse and repeat until you uncover all the items from this
                round.
              </li>

              <li>
                When you're done with the round, click{" "}
                <strong>Next Round</strong> above the board and repeat the
                process.
              </li>
            </ol>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-4">
          <h2 className="text-lg font-bold">
            Too many words/don't get it, just show me what to do
          </h2>

          <div className="aspect-[16/10]">
            <iframe
              className="w-full h-full"
              src="https://www.youtube.com/embed/sapLPzKUJp8"
              title="YouTube video player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </div>
  );
}
