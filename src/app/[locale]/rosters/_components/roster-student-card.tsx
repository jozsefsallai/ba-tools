import { useTranslations } from "next-intl";
import {
  type RosterItem,
  starsText,
} from "@/app/[locale]/rosters/_lib/roster-items";
import { StudentCard } from "@/components/common/student-card";
import { cn } from "@/lib/utils";

type RosterStudentCardProps = {
  item: RosterItem;
  className?: string;
};

export function RosterStudentCard({ item, className }: RosterStudentCardProps) {
  const t = useTranslations();

  const stars = item.ueLevel
    ? starsText(item)
    : `${t("tools.roster.rosterItemEditor.star")} ${item.starLevel}`;

  return (
    <span className={cn("relative", className)}>
      <span aria-hidden>
        <StudentCard
          student={item.student}
          level={item.level}
          starLevel={item.starLevel}
          ueLevel={item.ueLevel ?? undefined}
          borrowed={Boolean(item.featuredBorrowSlot)}
        />
      </span>

      <span className="sr-only">
        {t("tools.roster.rosterItemEditor.level")} {item.level}, {stars},
      </span>
    </span>
  );
}
