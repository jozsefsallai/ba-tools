import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { TimelineView } from "@/app/[locale]/timelines/[id]/_components/timeline-view";
import { redirect } from "@/i18n/navigation";
import { getPublicTimelineMetadata } from "@/lib/og/public-timeline.server";

type PageParams = {
  id: string;
};

type TimelinePageProps = {
  params: Promise<PageParams>;
};

export async function generateMetadata({
  params,
}: TimelinePageProps): Promise<Metadata> {
  try {
    const { id } = await params;

    return await getPublicTimelineMetadata("timeline", id, await getLocale());
  } catch {
    return redirect({
      href: "/404",
      locale: await getLocale(),
    });
  }
}

export default async function TimelinePage({ params }: TimelinePageProps) {
  const { id } = await params;

  return <TimelineView id={id} />;
}
