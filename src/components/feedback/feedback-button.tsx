"use client";

import {
  BugIcon,
  HeartIcon,
  LightbulbIcon,
  type LucideIcon,
  MessageSquareTextIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { FeedbackPopover } from "@/components/feedback/feedback-popover";
import { Button } from "@/components/ui/button";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  FEEDBACK_TOPICS,
  type FeedbackTopic,
  feedbackDraft,
} from "@/lib/feedback/kikoe.client";

const TOPIC_ICONS: Record<FeedbackTopic, LucideIcon> = {
  problem: BugIcon,
  idea: LightbulbIcon,
  thanks: HeartIcon,
};

type SiteFeedbackPopoverProps = {
  side: "right" | "bottom";
  children: ReactNode;
};

function SiteFeedbackPopover({ side, children }: SiteFeedbackPopoverProps) {
  const t = useTranslations();

  if (!feedbackDraft) {
    return null;
  }

  return (
    <FeedbackPopover
      draft={feedbackDraft}
      title={t("common.feedback.title")}
      side={side}
      topics={FEEDBACK_TOPICS.map((value) => ({
        value,
        label: t(`common.feedback.topics.${value}.label`),
        placeholder: t(`common.feedback.topics.${value}.placeholder`),
        icon: TOPIC_ICONS[value],
      }))}
      ratingLabel={t("common.feedback.rating.label")}
      note={t("common.feedback.note")}
      trigger={children}
    />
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
        <SiteFeedbackPopover side="right">
          <SidebarMenuButton>
            <MessageSquareTextIcon />
            <span>{t("common.feedback.button")}</span>
          </SidebarMenuButton>
        </SiteFeedbackPopover>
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
    <SiteFeedbackPopover side="bottom">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("common.feedback.button")}
        className="-mr-1 ml-auto"
      >
        <MessageSquareTextIcon />
      </Button>
    </SiteFeedbackPopover>
  );
}
