import { useTranslations } from "next-intl";
import type { RosterTileNote } from "@/app/[locale]/rosters/(own)/_components/roster-tile-grid";
import { starsText } from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import { useBuildLabels } from "@/app/[locale]/rosters/(own)/_lib/use-build-labels";
import {
  isKnown,
  type KnownStudent,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scan-groups";
import type { ScannedStudent } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import type { NumericField } from "@/lib/roster-scan/types";

const MAX_NAMED_FIELDS = 2;

const NUMERIC_FIELDS: NumericField[] = [
  "level",
  "relationshipRank",
  "ex",
  "basic",
  "enhanced",
  "sub",
  "equipmentSlot1",
  "equipmentSlot2",
  "equipmentSlot3",
  "equipmentSlot4",
  "hpLevel",
  "attackLevel",
  "healLevel",
];

export function useScanNotes() {
  const t = useTranslations();

  const labelOf = useBuildLabels();

  function doubtsOf(scanned: KnownStudent) {
    const labels = new Set(
      scanned.scan.uncertain.map((field) =>
        labelOf(field, scanned.item.student),
      ),
    );

    const named = [
      ...(scanned.studentUncertain
        ? [
            t("tools.roster.scan.check.student"),
          ]
        : []),
      ...labels,
    ];

    return named.length > MAX_NAMED_FIELDS
      ? t("tools.roster.scan.check.values", {
          count: named.length,
        })
      : named.join(", ");
  }

  function changesOf({ item, current }: KnownStudent) {
    if (!current) {
      return null;
    }

    const changes = NUMERIC_FIELDS.filter(
      (field) => item[field] !== current[field],
    ).map((field) =>
      t("tools.roster.scan.results.change", {
        label: labelOf(field, item.student),
        before: current[field],
        value: item[field],
      }),
    );

    if (starsText(item) !== starsText(current)) {
      changes.unshift(
        t("tools.roster.scan.results.change", {
          label: "",
          before: starsText(current),
          value: starsText(item),
        }).trim(),
      );
    }

    return changes.length > 1
      ? t("tools.roster.scan.results.changes", {
          count: changes.length,
        })
      : changes[0];
  }

  return function noteOf(scanned: ScannedStudent): RosterTileNote | undefined {
    if (!isKnown(scanned)) {
      return {
        tone: "doubtful",
        text: t("tools.roster.scan.check.pickStudent"),
      };
    }

    if (scanned.needsCheck) {
      return {
        tone: "doubtful",
        text: doubtsOf(scanned),
      };
    }

    const changes = changesOf(scanned);

    return changes
      ? {
          tone: "changed",
          text: changes,
        }
      : undefined;
  };
}
