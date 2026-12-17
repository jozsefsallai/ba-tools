import { HelpCircleIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { InventoryManagementSimulatorView } from "@/app/[locale]/inventory-management/_components/simulator-view";
import { HelpSheet } from "@/components/sheets/help-sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getCardMetadata } from "@/lib/og-metadata.server";

const HOW_TO_STEPS = [
  "preset",
  "board",
  "uncover",
  "surroundings",
  "copy",
  "repeat",
  "nextRound",
  "save",
] as const;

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
          <h2 className="text-lg font-bold">
            {t("tools.inventoryManagement.howTo.title")}
          </h2>

          <div className="prose dark:prose-invert max-w-full">
            <ol>
              {HOW_TO_STEPS.map((step) => (
                <li key={step}>
                  {t.rich(`tools.inventoryManagement.howTo.steps.${step}`, {
                    strong: (children) => <strong>{children}</strong>,
                  })}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-4">
          <h2 className="text-lg font-bold">
            {t("tools.inventoryManagement.howTo.videoTitle")}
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
