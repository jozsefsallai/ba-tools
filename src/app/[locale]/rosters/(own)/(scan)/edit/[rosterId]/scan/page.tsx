import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { RosterScanner } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/roster-scanner";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Id } from "~convex/dataModel";

export default async function RosterScanPage({
  params,
}: {
  params: Promise<{
    rosterId: Id<"roster">;
  }>;
}) {
  const t = await getTranslations();

  const { rosterId } = await params;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" asChild>
          <Link href={`/rosters/edit/${rosterId}`}>
            <ChevronLeft />

            {t("common.backTo", {
              destination: t("tools.roster.scan.roster"),
            })}
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold">{t("tools.roster.scan.title")}</h1>

          <p className="text-muted-foreground max-w-prose text-sm">
            {t("tools.roster.scan.description")}
          </p>
        </div>

        <RosterScanner rosterId={rosterId} />
      </div>
    </div>
  );
}
