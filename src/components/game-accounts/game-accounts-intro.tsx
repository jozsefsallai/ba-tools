"use client";

import { useConvexAuth } from "convex/react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useGameAccounts } from "@/hooks/use-game-accounts";
import { useStoredToggle } from "@/hooks/use-stored-toggle";
import { Link, usePathname } from "@/i18n/navigation";
import { useQueryWithStatus } from "@/lib/convex";
import { api } from "~convex/api";

const STORAGE_KEY = "game-accounts-intro-seen";

const GAME_ACCOUNTS_HREF = "/user/game-accounts";

/**
 * Asks users with data from before game accounts to sort it, once per browser.
 * Anyone with a game account knows about them already, and may have left the
 * rest of their data out on purpose.
 */
export function GameAccountsIntro() {
  const t = useTranslations();

  const pathname = usePathname();

  const { isAuthenticated } = useConvexAuth();

  const { accounts } = useGameAccounts();

  const legacy = useQueryWithStatus(
    api.gameAccounts.hasLegacy,
    isAuthenticated ? {} : "skip",
  );

  const [seen, setSeen] = useStoredToggle(STORAGE_KEY, false);

  const open =
    !seen &&
    accounts?.length === 0 &&
    legacy.data === true &&
    !pathname.startsWith(GAME_ACCOUNTS_HREF);

  return (
    <Dialog open={open} onOpenChange={() => setSeen(true)}>
      <DialogContent>
        <DialogHeader className="text-left">
          <DialogTitle>{t("common.gameAccounts.intro.title")}</DialogTitle>

          <DialogDescription>
            {t("common.gameAccounts.intro.description")}
          </DialogDescription>
        </DialogHeader>

        <p className="text-sm">{t("common.gameAccounts.intro.migrate")}</p>

        <DialogFooter>
          <Button variant="outline" onClick={() => setSeen(true)}>
            {t("common.gameAccounts.intro.later")}
          </Button>

          <Button asChild>
            <Link
              href={`${GAME_ACCOUNTS_HREF}/migrate`}
              onClick={() => setSeen(true)}
            >
              {t("common.gameAccounts.legacy.action")}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
