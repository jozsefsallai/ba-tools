import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export async function AboutNote({ showPlanaLink }: { showPlanaLink: boolean }) {
  const t = await getTranslations();

  return (
    <section aria-labelledby="about-site" className="flex flex-col gap-3">
      <h2 id="about-site" className="border-b pb-2 text-xl font-semibold">
        {t("static.home.about.title")}
      </h2>

      <div className="flex flex-col gap-3 text-sm">
        <p>
          {t.rich("static.home.about.hobby", {
            github: (children) => (
              <a
                href="https://github.com/jozsefsallai/ba-tools"
                target="_blank"
                rel="noreferrer noopener"
                className="font-medium underline"
              >
                {children}
              </a>
            ),
          })}
        </p>

        <p>
          {t.rich("static.home.about.feedback", {
            discord: (children) => (
              <a
                href="discord://open/users/245890903133257730"
                className="font-medium underline"
              >
                {children}
              </a>
            ),
          })}
        </p>
      </div>

      {showPlanaLink && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/plana">{t("static.home.planaPat")}</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
