import Image from "next/image";
import { useTranslations } from "next-intl";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TERRAIN_GRADES_ASC, TERRAIN_MOOD_ICONS } from "@/lib/terrain";
import { cn } from "@/lib/utils";

type FeedbackRatingProps = {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
};

export function FeedbackRating({
  label,
  value,
  onChange,
}: FeedbackRatingProps) {
  const t = useTranslations();

  return (
    <ToggleGroup
      type="single"
      value={value ? String(value) : ""}
      aria-label={label}
      onValueChange={(next) => onChange(next ? Number(next) : undefined)}
      className="-ml-1"
    >
      {TERRAIN_GRADES_ASC.map((grade, index) => {
        const gradeLabel = t(`common.feedback.rating.${grade}`);

        return (
          <ToggleGroupItem
            key={grade}
            value={String(index + 1)}
            aria-label={gradeLabel}
            title={gradeLabel}
            className="group/mood size-9 min-w-0 rounded-full p-1 hover:bg-transparent data-[state=on]:bg-transparent"
          >
            <Image
              src={TERRAIN_MOOD_ICONS[grade]}
              alt=""
              className={cn(
                "size-7 transition group-hover/mood:scale-110 group-data-[state=on]/mood:scale-120 motion-reduce:transition-none",
                value !== undefined &&
                  "group-data-[state=off]/mood:opacity-40 group-data-[state=off]/mood:grayscale",
              )}
            />
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
