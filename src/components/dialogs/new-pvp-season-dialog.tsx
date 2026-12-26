"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, useRef, useState } from "react";
import { toast } from "sonner";
import { GameAccountPicker } from "@/components/game-accounts/game-account-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type LinkableRecord,
  useNewRecordAccount,
} from "@/hooks/use-game-accounts";
import { track } from "@/lib/analytics/posthog.client";
import {
  getPvpSeasonsForServer,
  LATEST_PVP_SEASON_BY_SERVER,
  type PVP_SEASONS,
} from "@/lib/types";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

// An account can have any number of logs, so none of them is in the way
const NO_LOGS: LinkableRecord[] = [];

export type NewPVPSeasonDialogProps = PropsWithChildren<{
  onCreate?: (id: Id<"pvpSeason">) => any;
}>;

export function NewPVPSeasonDialog({
  onCreate,
  children,
}: NewPVPSeasonDialogProps) {
  const t = useTranslations();

  const createMutation = useMutation(api.pvp.createSeason);

  const [name, setName] = useState("");
  const [picked, setPicked] = useState<Id<"gameAccount"> | null>(null);

  const [pickedSeason, setPickedSeason] = useState<number | null>(null);

  const [requestInProgress, setRequestInProgress] = useState(false);

  const closeRef = useRef<HTMLButtonElement>(null);

  const gameAccount = useNewRecordAccount({
    table: "pvpSeason",
    records: NO_LOGS,
    picked,
  });

  const gameServer = gameAccount?.gameServer ?? "JP";
  const latestSeason = LATEST_PVP_SEASON_BY_SERVER[gameServer];
  const seasonNumber = Math.min(pickedSeason ?? latestSeason, latestSeason);

  async function handleCreate() {
    if (requestInProgress || !gameAccount) {
      return;
    }

    setRequestInProgress(true);

    try {
      const seasonId = await createMutation({
        gameAccountId: gameAccount._id,
        name,
        seasonNumber: seasonNumber as (typeof PVP_SEASONS)[number],
      });

      track("pvp_season_saved", {
        is_new: true,
        game_server: gameServer,
        season_number: seasonNumber,
      });

      await onCreate?.(seasonId);
      closeRef.current?.click();
    } catch (err) {
      console.error(err);
      toast.error(t("tools.pvp.toasts.seasonCreateFail"));
    } finally {
      setRequestInProgress(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("tools.pvp.newSeason.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.pvp.newSeason.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <GameAccountPicker
            table="pvpSeason"
            records={NO_LOGS}
            value={gameAccount?._id}
            onChange={setPicked}
          />

          <div className="flex flex-col gap-2">
            <Label htmlFor="pvp-season-name">
              {t("tools.pvp.newSeason.seasonName")}
            </Label>

            <Input
              id="pvp-season-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="pvp-season-number">
              {t("tools.pvp.newSeason.seasonNumber")}
            </Label>

            <Select
              disabled={!gameAccount}
              value={seasonNumber.toString()}
              onValueChange={(value) => setPickedSeason(Number(value))}
            >
              <SelectTrigger id="pvp-season-number">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {getPvpSeasonsForServer(gameServer).map((season) => (
                  <SelectItem key={season} value={season.toString()}>
                    {season}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <DialogClose ref={closeRef} />

          <Button
            type="submit"
            onClick={handleCreate}
            disabled={requestInProgress || !gameAccount}
          >
            {t("common.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
