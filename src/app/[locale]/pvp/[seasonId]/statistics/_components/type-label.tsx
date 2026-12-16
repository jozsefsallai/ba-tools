import { useTranslations } from "next-intl";
import { TYPE_COLOR_CLASSES } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/colors";
import { attackTypeColor, defenseTypeColor } from "@/lib/combat-colors";
import { cn } from "@/lib/utils";
import type { AttackType, DefenseType } from "~prisma";

export type TypeLabelProps =
  | {
      kind: "attackType";
      type: AttackType;
    }
  | {
      kind: "defenseType";
      type: DefenseType;
    };

export function typeColorClass({ kind, type }: TypeLabelProps) {
  const color =
    kind === "attackType" ? attackTypeColor(type) : defenseTypeColor(type);

  return color ? TYPE_COLOR_CLASSES[color] : "bg-neutral-500";
}

export function TypeLabel(props: TypeLabelProps) {
  const t = useTranslations();

  return (
    <span className="flex items-center gap-2">
      <span
        className={cn(
          "h-4 w-3 shrink-0 -skew-x-12 rounded-[2px]",
          typeColorClass(props),
        )}
      />

      {props.kind === "attackType"
        ? t(`common.attackType.${props.type}`)
        : t(`common.defenseType.${props.type}`)}
    </span>
  );
}
