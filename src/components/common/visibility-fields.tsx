import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Doc } from "~convex/dataModel";

type Visibility = Doc<"timeline">["visibility"];

type VisibilityFieldProps = {
  value: Visibility;
  onChange: (value: Visibility) => void;
};

type ShowCreatorFieldProps = {
  value: boolean;
  onChange: (value: boolean) => void;
};

/** Whether something the user saved is private or public. */
export function VisibilityField({ value, onChange }: VisibilityFieldProps) {
  const t = useTranslations();

  return (
    <div className="flex gap-2 items-center">
      <Label className="shrink-0">{t("common.visibility")}</Label>

      <Select
        value={value}
        onValueChange={(val) => onChange(val as Visibility)}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="private">{t("common.private")}</SelectItem>
          <SelectItem value="public">{t("common.public")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

/** Whether a public page shows who made it. */
export function ShowCreatorField({ value, onChange }: ShowCreatorFieldProps) {
  const t = useTranslations();

  return (
    <div className="flex gap-2 items-center">
      <Label className="shrink-0">{t("common.showCreator")}</Label>

      <Select
        value={value ? "yes" : "no"}
        onValueChange={(val) => onChange(val === "yes")}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="no">{t("common.no")}</SelectItem>
          <SelectItem value="yes">{t("common.yes")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
