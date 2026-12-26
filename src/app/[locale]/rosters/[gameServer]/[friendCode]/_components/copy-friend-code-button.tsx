"use client";

import { CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { CopyButton } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/copy-button";
import { track } from "@/lib/analytics/posthog.client";

type CopyFriendCodeButtonProps = Pick<
  ComponentProps<typeof CopyButton>,
  "children" | "className" | "size"
> & {
  friendCode: string;
};

export function CopyFriendCodeButton({
  friendCode,
  ...props
}: CopyFriendCodeButtonProps) {
  const t = useTranslations();

  async function handleCopy() {
    await navigator.clipboard.writeText(friendCode);

    track("roster_friend_code_copied");
  }

  return (
    <CopyButton
      {...props}
      icon={CopyIcon}
      copiedText={t("tools.roster.view.toasts.friendCodeCopied")}
      failedText={t("tools.roster.view.toasts.friendCodeCopyFailed")}
      onCopy={handleCopy}
    />
  );
}
