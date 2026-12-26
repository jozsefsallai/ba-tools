"use client";

import { ExternalLinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { BondRank } from "@/app/[locale]/rosters/_components/bond-rank";
import { RosterStudentCard } from "@/app/[locale]/rosters/_components/roster-student-card";
import {
  EQUIPMENT_FIELDS,
  hasBondGearOnServer,
  type RosterItem,
  SKILL_FIELDS,
  studentShortName,
  TALENT_FIELDS,
} from "@/app/[locale]/rosters/_lib/roster-items";
import { useBuildLabels } from "@/app/[locale]/rosters/_lib/use-build-labels";
import { CopyFriendCodeButton } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/copy-friend-code-button";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { NumericField } from "@/lib/roster-scan/types";
import type { GameServer } from "@/lib/types";
import { cn } from "@/lib/utils";

type StudentBuildProps = {
  item: RosterItem;
  gameServer: GameServer;
};

type StudentBuildActionsProps = {
  item: RosterItem;
  friendCode: string;
};

type BuildValuesProps = {
  title: string;
  item: RosterItem;
  fields: NumericField[];
  prefix?: string;
};

function BuildValues({ title, item, fields, prefix = "" }: BuildValuesProps) {
  const labelOf = useBuildLabels();

  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-sm font-semibold">{title}</h3>

      <dl className="grid grid-cols-4 gap-2">
        {fields.map((field) => (
          <div key={field} className="min-w-0">
            <dt className="text-muted-foreground truncate text-xs">
              {labelOf(field, item.student)}
            </dt>

            <dd
              className={cn(
                "text-lg font-semibold tabular-nums",
                item[field] === 0 && "text-muted-foreground font-normal",
              )}
            >
              {item[field] === 0 ? "-" : `${prefix}${item[field]}`}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function StudentBuild({ item, gameServer }: StudentBuildProps) {
  const t = useTranslations();

  const { student } = item;

  const hasBondGear =
    hasBondGearOnServer(student, gameServer) || item.equipmentSlot4 > 0;

  return (
    <>
      <div className="flex items-center gap-4">
        <RosterStudentCard item={item} className="ml-2 shrink-0" />

        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="text-xl leading-tight font-bold text-balance">
            {studentShortName(student)}
          </h2>

          <BondRank rank={item.relationshipRank} className="text-sm" />
        </div>
      </div>

      <BuildValues
        title={t("tools.roster.rosterItemEditor.skills")}
        item={item}
        fields={SKILL_FIELDS}
      />

      <BuildValues
        title={t("tools.roster.rosterItemEditor.equipment")}
        item={item}
        fields={
          hasBondGear
            ? [
                ...EQUIPMENT_FIELDS,
                "equipmentSlot4",
              ]
            : EQUIPMENT_FIELDS
        }
        prefix="T"
      />

      <BuildValues
        title={t("tools.roster.rosterItemEditor.talent")}
        item={item}
        fields={TALENT_FIELDS}
      />
    </>
  );
}

export function StudentBuildActions({
  item,
  friendCode,
}: StudentBuildActionsProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-wrap gap-2">
      {item.featuredBorrowSlot && (
        <CopyFriendCodeButton
          friendCode={friendCode}
          size="sm"
          className="grow"
        >
          {t("tools.roster.view.copyFriendCode")}
        </CopyFriendCodeButton>
      )}

      <Button variant="outline" size="sm" className="grow" asChild>
        <Link href={`/students/${item.student.id}`} target="_blank">
          <ExternalLinkIcon />
          {t("tools.roster.view.studentPage")}
        </Link>
      </Button>
    </div>
  );
}
