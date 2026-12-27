"use client";

import { SignInButton } from "@clerk/nextjs";
import { CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ShowCreatorField,
  VisibilityField,
} from "@/components/common/visibility-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { track } from "@/lib/analytics/posthog.client";
import type { LocalLayout } from "@/lib/cafe-planner/merge-layouts";
import type { LayoutContent } from "@/lib/cafe-planner/saved-layout";

type ShareDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saved: LocalLayout | undefined;
  signedIn: boolean;
  onChange: (
    changes: Pick<LayoutContent, "visibility" | "showCreator">,
  ) => void;
  onMoveToAccount: () => void;
};

type ShareSettingsProps = Pick<ShareDialogProps, "onChange"> & {
  saved: LocalLayout;
};

function ShareSettings({ saved, onChange }: ShareSettingsProps) {
  const t = useTranslations();

  const { visibility, showCreator, docId, dirty, isShared } = saved;

  const link =
    docId && typeof window !== "undefined"
      ? `${window.location.origin}/cafe-planner/${docId}`
      : null;

  async function copyLink() {
    if (!link) {
      return;
    }

    try {
      await navigator.clipboard.writeText(link);
      toast.success(t("tools.cafePlanner.share.copied"));
      track("cafe_layout_link_copied");
    } catch {
      toast.error(t("tools.cafePlanner.share.copyFailed"));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <VisibilityField
        value={visibility}
        onChange={(next) =>
          onChange({
            visibility: next,
            showCreator,
          })
        }
      />

      {visibility === "public" && (
        <ShowCreatorField
          value={showCreator}
          onChange={(next) =>
            onChange({
              visibility,
              showCreator: next,
            })
          }
        />
      )}

      {visibility === "public" && link && (
        <div className="flex gap-2">
          <Input
            readOnly
            aria-label={t("tools.cafePlanner.share.link")}
            value={link}
            onFocus={(event) => event.target.select()}
          />

          <Button onClick={copyLink}>
            <CopyIcon />
            {t("tools.cafePlanner.share.copy")}
          </Button>
        </div>
      )}

      {visibility === "public" && dirty && (
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.share.pending")}
        </p>
      )}

      {visibility === "private" && isShared && (
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.share.stillPublic")}
        </p>
      )}
    </div>
  );
}

export function ShareDialog({
  open,
  onOpenChange,
  saved,
  signedIn,
  onChange,
  onMoveToAccount,
}: ShareDialogProps) {
  const t = useTranslations();

  function renderContent() {
    if (!saved) {
      return (
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.share.empty")}
        </p>
      );
    }

    if (saved.owner !== null) {
      return <ShareSettings saved={saved} onChange={onChange} />;
    }

    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.share.deviceOnly")}
        </p>

        {signedIn ? (
          <Button onClick={onMoveToAccount}>
            {t("tools.cafePlanner.layouts.moveToAccount")}
          </Button>
        ) : (
          <SignInButton mode="modal" oauthFlow="popup">
            <Button>{t("common.signIn")}</Button>
          </SignInButton>
        )}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("tools.cafePlanner.share.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.cafePlanner.share.description")}
          </DialogDescription>
        </DialogHeader>

        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
