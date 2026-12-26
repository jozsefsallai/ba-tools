import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { track } from "@/lib/analytics/posthog.client";
import { getErrorMessage } from "@/lib/convex-error";
import type { GameAccountFields } from "@/lib/game-accounts/groups";
import { api } from "~convex/api";

export function useCreateGameAccount() {
  const t = useTranslations();

  const createAccount = useMutation(api.gameAccounts.create);

  return async (fields: GameAccountFields) => {
    try {
      const id = await createAccount(fields);

      track("game_account_saved", {
        is_new: true,
        game_server: fields.gameServer,
      });

      return id;
    } catch (error) {
      console.error(error);

      toast.error(t("common.gameAccounts.form.createFailed"), {
        description: getErrorMessage(error),
      });

      return null;
    }
  };
}
