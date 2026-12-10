import { getLocale } from "next-intl/server";
import { CHANGELOG } from "@/changelog";
import { ChangelogItem } from "@/components/common/changelog-item";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("changelog", await getLocale());
}

export default function ChangelogPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 pb-8">
      <h1 className="border-b pb-2 text-2xl font-semibold">Changelog</h1>

      <div className="flex flex-col gap-10 md:grid md:grid-cols-[max-content_1fr] md:gap-x-6">
        {CHANGELOG.map((item, idx) => (
          <ChangelogItem key={idx} data={item} />
        ))}
      </div>
    </div>
  );
}
