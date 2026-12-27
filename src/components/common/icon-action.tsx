import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type IconActionProps = ComponentProps<typeof Button> & {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
};

export function IconAction({
  icon: Icon,
  label,
  shortcut,
  className,
  ...props
}: IconActionProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={label}
          {...props}
          className={cn("pointer-coarse:size-10", className)}
        >
          <Icon />
        </Button>
      </TooltipTrigger>

      <TooltipContent>
        {shortcut ? `${label} (${shortcut})` : label}
      </TooltipContent>
    </Tooltip>
  );
}
