import { getTranslations } from "next-intl/server";
import { CHANGELOG } from "@/changelog";
import { ChangelogGroup } from "@/components/common/changelog-item";
import { Link } from "@/i18n/navigation";

export async function LatestUpdate() {
  const t = await getTranslations();

  const latest = CHANGELOG[0];

  if (!latest) {
    return null;
  }

  return (
    <section aria-labelledby="latest-update" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4 border-b pb-2">
        <h2 id="latest-update" className="text-xl font-semibold">
          {t("static.home.changelog.latestUpdate")}
        </h2>

        <span className="text-sm text-muted-foreground">{latest.date}</span>
      </div>

      <div className="flex flex-col gap-5 text-sm">
        <ChangelogGroup title="Features" items={latest.features} />
        <ChangelogGroup title="Fixes" items={latest.fixes} />
        <ChangelogGroup title="Changes" items={latest.changes} />
      </div>

      <Link
        href="/changelog"
        className="self-start text-sm font-medium text-sky-700 hover:underline dark:text-sky-400"
      >
        {t("static.home.changelog.viewAll")}
      </Link>
    </section>
  );
}
