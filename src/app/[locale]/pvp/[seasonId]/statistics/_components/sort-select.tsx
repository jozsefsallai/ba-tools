import { useTranslations } from "next-intl";
import {
  RELIABLE_BATTLES,
  type RecordSort,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type StatisticsSort = RecordSort | "recent";

type SortSelectProps<Sort extends StatisticsSort> = {
  value: Sort;
  options: readonly Sort[];
  onChange: (sort: Sort) => void;
};

type SortedHintProps = {
  sort: StatisticsSort;
  children: string;
};

export function SortSelect<Sort extends StatisticsSort>({
  value,
  options,
  onChange,
}: SortSelectProps<Sort>) {
  const t = useTranslations();

  return (
    <Select value={value} onValueChange={(next) => onChange(next as Sort)}>
      <SelectTrigger
        className="h-8 w-44"
        aria-label={t("tools.pvp.statistics.sort.label")}
      >
        <SelectValue />
      </SelectTrigger>

      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {t(`tools.pvp.statistics.sort.${option as StatisticsSort}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function SortedHint({ sort, children }: SortedHintProps) {
  const t = useTranslations();

  if (sort !== "best" && sort !== "worst") {
    return children;
  }

  return t("tools.pvp.statistics.sort.fewBattlesLast", {
    description: children,
    count: RELIABLE_BATTLES,
  });
}
