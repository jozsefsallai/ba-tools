"use client";

import type { FieldDefinitions } from "@kikoe/react";
import { type ComponentProps, type ReactNode, useState } from "react";
import {
  FeedbackForm,
  type FeedbackFormProps,
} from "@/components/feedback/feedback-form";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type FeedbackPopoverProps<
  Topic extends string,
  Fields extends FieldDefinitions,
> = Omit<FeedbackFormProps<Topic, Fields>, "onSent"> & {
  title: string;
  side: ComponentProps<typeof PopoverContent>["side"];
  trigger: ReactNode;
  onOpen?: () => void;
  onSent?: () => void;
};

export function FeedbackPopover<
  Topic extends string,
  Fields extends FieldDefinitions,
>({
  title,
  side,
  trigger,
  onOpen,
  onSent,
  ...formProps
}: FeedbackPopoverProps<Topic, Fields>) {
  const [open, setOpen] = useState(false);

  function handleOpenChange(next: boolean) {
    setOpen(next);

    if (next) {
      onOpen?.();
    }
  }

  function handleSent() {
    setOpen(false);
    onSent?.();
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>

      <PopoverContent
        side={side}
        align="end"
        sideOffset={8}
        collisionPadding={16}
        aria-label={title}
        data-kikoe-ignore
        className="max-h-(--radix-popover-content-available-height) w-96 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <FeedbackForm {...formProps} onSent={handleSent} />
      </PopoverContent>
    </Popover>
  );
}
