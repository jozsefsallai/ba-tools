import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { TimelineGroupView } from "@/app/[locale]/timelines/g/_components/timeline-group-view";
import { redirect } from "@/i18n/navigation";
import { getPublicTimelineMetadata } from "@/lib/og/public-timeline.server";
import type { Id } from "~convex/dataModel";

type PageParams = {
  id: Id<"timelineGroup">;
};

type TimelineGroupPageProps = {
  params: Promise<PageParams>;
};

export async function generateMetadata({
  params,
}: TimelineGroupPageProps): Promise<Metadata> {
  try {
    const { id } = await params;

    return await getPublicTimelineMetadata(
      "timeline-group",
      id,
      await getLocale(),
    );
  } catch {
    return redirect({
      href: "/404",
      locale: await getLocale(),
    });
  }
}

export default async function TimelineGroupPage({
  params,
}: TimelineGroupPageProps) {
  const { id } = await params;

  return <TimelineGroupView id={id} />;
}
