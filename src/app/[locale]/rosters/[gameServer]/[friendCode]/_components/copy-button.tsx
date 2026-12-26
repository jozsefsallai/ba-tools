"use client";

import { CheckIcon, LoaderCircleIcon, type LucideIcon } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const COPIED_DURATION = 3000;

type CopyState = "idle" | "copying" | "copied";

type CopyButtonProps = Omit<ComponentProps<typeof Button>, "onClick"> & {
  icon: LucideIcon;
  copiedText: string;
  failedText: string;
  onCopy: () => Promise<void>;
};

function CopyStateIcon({
  state,
  icon: Icon,
}: {
  state: CopyState;
  icon: LucideIcon;
}) {
  if (state === "copying") {
    return <LoaderCircleIcon className="animate-spin" />;
  }

  return state === "copied" ? <CheckIcon /> : <Icon />;
}

export function CopyButton({
  icon,
  copiedText,
  failedText,
  onCopy,
  children,
  ...props
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");

  async function handleCopy() {
    if (state !== "idle") {
      return;
    }

    setState("copying");

    try {
      await onCopy();

      setState("copied");
      toast.success(copiedText);

      setTimeout(() => setState("idle"), COPIED_DURATION);
    } catch (error) {
      console.error(error);

      setState("idle");
      toast.error(failedText);
    }
  }

  return (
    <Button {...props} aria-busy={state === "copying"} onClick={handleCopy}>
      <CopyStateIcon state={state} icon={icon} />
      {children}
    </Button>
  );
}
