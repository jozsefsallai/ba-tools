import { useTranslations } from "next-intl";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { creatorOf } from "~convex-lib/ownership";

type CreatorBylineProps = {
  user: ReturnType<typeof creatorOf>;
};

/** "Created by" with the creator's avatar and name, on public pages. */
export function CreatorByline({ user }: CreatorBylineProps) {
  const t = useTranslations();

  const displayName =
    user.name?.trim() || user.username.trim() || t("common.unknownUser");

  return (
    <div className="flex items-center gap-1 text-sm text-muted-foreground">
      <span>{t("common.createdBy")}</span>

      <Avatar className="size-6">
        <AvatarFallback>{displayName[0]}</AvatarFallback>

        <AvatarImage src={user.avatar} />
      </Avatar>

      <span className="font-bold">{displayName}</span>
    </div>
  );
}
