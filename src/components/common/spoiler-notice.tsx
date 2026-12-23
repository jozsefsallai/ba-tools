import { EyeOffIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SpoilerNoticeProps = {
  message: string;
  revealLabel: string;
  onReveal: () => void;
  buttonProps?: Pick<
    ComponentProps<typeof Button>,
    "tabIndex" | "onPointerDown"
  >;
  className?: string;
};

export function SpoilerNotice({
  message,
  revealLabel,
  onReveal,
  buttonProps,
  className,
}: SpoilerNoticeProps) {
  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center",
        className,
      )}
    >
      <EyeOffIcon className="text-muted-foreground size-6" />

      <p className="text-sm font-medium">{message}</p>

      <Button
        variant="outline"
        size="sm"
        className="bg-background/80 backdrop-blur"
        onClick={onReveal}
        {...buttonProps}
      >
        {revealLabel}
      </Button>
    </div>
  );
}
