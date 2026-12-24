"use client";

import { MessageSquareTextIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { feedbackDraft } from "@/lib/feedback/kikoe.client";

type FeedbackPopoverProps = {
  side: "right" | "bottom";
  children: React.ReactNode;
};

function FeedbackPopover({ side, children }: FeedbackPopoverProps) {
  const t = useTranslations();

  const [open, setOpen] = useState(false);

  if (!feedbackDraft) {
    return null;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>

      <PopoverContent
        side={side}
        align="end"
        sideOffset={8}
        collisionPadding={16}
        aria-label={t("common.feedback.title")}
        data-kikoe-ignore
        className="max-h-(--radix-popover-content-available-height) w-96 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <FeedbackForm draft={feedbackDraft} onSent={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

export function SidebarFeedbackButton() {
  const t = useTranslations();

  const { isMobile } = useSidebar();

  // On phones the sidebar is a modal sheet, so the button is in the header.
  if (isMobile || !feedbackDraft) {
    return null;
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <FeedbackPopover side="right">
          <SidebarMenuButton>
            <MessageSquareTextIcon />
            <span>{t("common.feedback.button")}</span>
          </SidebarMenuButton>
        </FeedbackPopover>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function HeaderFeedbackButton() {
  const t = useTranslations();

  const { isMobile } = useSidebar();

  if (!isMobile) {
    return null;
  }

  return (
    <FeedbackPopover side="bottom">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("common.feedback.button")}
        className="-mr-1 ml-auto"
      >
        <MessageSquareTextIcon />
      </Button>
    </FeedbackPopover>
  );
}
