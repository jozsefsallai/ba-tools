import { useTranslations } from "next-intl";

const PANEL_ROWS = [
  "talents",
  "skills",
  "weapon",
  "gear",
];

export function RosterScanInstructions() {
  const t = useTranslations();

  return (
    <ul className="text-muted-foreground list-disc space-y-1.5 pl-5 text-sm">
      <li>{t("tools.roster.scan.instructions.page")}</li>
      <li>{t("tools.roster.scan.instructions.recording")}</li>
      <li>{t("tools.roster.scan.instructions.loading")}</li>
      <li>{t("tools.roster.scan.instructions.screenshots")}</li>
      <li>{t("tools.roster.scan.instructions.quality")}</li>
      <li>{t("tools.roster.scan.instructions.languages")}</li>
      <li>{t("tools.roster.scan.instructions.others")}</li>
    </ul>
  );
}

function StudentPageSketch() {
  const t = useTranslations();

  return (
    <figure className="flex flex-col gap-2">
      <div
        aria-hidden
        className="bg-muted/40 relative aspect-[16/10] w-full max-w-sm overflow-hidden rounded-md border"
      >
        <div className="bg-muted absolute inset-x-0 top-0 h-[5%]" />
        <div className="bg-muted absolute top-[24%] bottom-[12%] left-[17%] w-[22%] rounded-t-full" />
        <div className="bg-primary/70 absolute bottom-[12%] left-[2%] h-[9%] w-[31%] rounded-sm" />
        <div className="bg-muted absolute bottom-[3%] left-[3%] h-[8%] w-[29%] rounded-sm" />

        <div className="bg-muted absolute top-[20%] right-[5%] bottom-[14%] flex w-[43%] flex-col gap-[3%] rounded-sm p-[1.5%] pt-[6%]">
          {PANEL_ROWS.map((row) => (
            <div key={row} className="bg-primary/70 flex-1 rounded-sm" />
          ))}
        </div>
      </div>

      <figcaption className="text-muted-foreground text-sm">
        {t("tools.roster.scan.instructions.sketch")}
      </figcaption>
    </figure>
  );
}

export function RosterScanGuide() {
  const t = useTranslations();

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-semibold">
        {t("tools.roster.scan.instructions.title")}
      </h2>

      <RosterScanInstructions />
      <StudentPageSketch />
    </section>
  );
}
