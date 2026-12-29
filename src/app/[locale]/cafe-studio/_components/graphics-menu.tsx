import { SlidersHorizontalIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  GRAPHICS_CHOICES,
  type GraphicsChoice,
} from "@/lib/cafe-studio/quality";

type GraphicsMenuProps = {
  value: GraphicsChoice;
  onChange: (value: GraphicsChoice) => void;
  onCloseAutoFocus?: (event: Event) => void;
};

export function GraphicsMenu({
  value,
  onChange,
  onCloseAutoFocus,
}: GraphicsMenuProps) {
  const t = useTranslations();

  const label = t("tools.cafePlanner.graphics.label");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          title={label}
          aria-label={label}
          className="pointer-coarse:size-10"
        >
          <SlidersHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        side="top"
        className="w-64"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DropdownMenuLabel>{label}</DropdownMenuLabel>

        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => onChange(next as GraphicsChoice)}
        >
          {GRAPHICS_CHOICES.map((choice) => (
            <DropdownMenuRadioItem key={choice} value={choice}>
              <span className="flex flex-col">
                {t(`tools.cafePlanner.graphics.${choice}`)}

                <span className="text-xs text-muted-foreground">
                  {t(`tools.cafePlanner.graphics.${choice}Hint`)}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
