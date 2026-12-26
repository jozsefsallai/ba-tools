"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { LinkedAccountField } from "@/components/game-accounts/linked-account-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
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
import { track } from "@/lib/analytics/posthog.client";
import {
  GAME_SERVER_NAMES,
  GAME_SERVERS,
  type GameServer,
  getPvpSeasonsForServer,
  LATEST_PVP_SEASON_BY_SERVER,
  type PVPSeasonNumber,
} from "@/lib/types";
import { api } from "~convex/api";
import type { Doc } from "~convex/dataModel";

export type PVPSeasonEditDialogProps = {
  season: Doc<"pvpSeason">;
  children: ReactNode;
};

export function PVPSeasonEditDialog({
  season,
  children,
}: PVPSeasonEditDialogProps) {
  const t = useTranslations();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState(season.name);
  const [ownServer, setOwnServer] = useState<GameServer>(season.gameServer);

  const [pickedSeason, setPickedSeason] = useState<PVPSeasonNumber | undefined>(
    season.seasonNumber,
  );

  const [isSaving, setIsSaving] = useState(false);

  const updateSeason = useMutation(api.pvp.updateSeason);

  const gameServer = season.gameAccountId ? season.gameServer : ownServer;
  const latestSeason = LATEST_PVP_SEASON_BY_SERVER[gameServer];

  const seasonNumber =
    pickedSeason && pickedSeason > latestSeason ? latestSeason : pickedSeason;

  function handleOpenChange(isOpen: boolean) {
    if (isOpen) {
      setName(season.name);
      setOwnServer(season.gameServer);
      setPickedSeason(season.seasonNumber);
    }

    setOpen(isOpen);
  }

  async function handleSave() {
    if (!name.trim() || !seasonNumber || isSaving) {
      return;
    }

    setIsSaving(true);

    try {
      await updateSeason({
        seasonId: season._id,
        name,
        gameServer,
        seasonNumber,
      });

      track("pvp_season_saved", {
        is_new: false,
        game_server: gameServer,
        season_number: seasonNumber,
      });

      toast.success(t("tools.pvp.seasonEdit.saved"));
      setOpen(false);
    } catch (error) {
      console.error(error);
      toast.error(t("tools.pvp.seasonEdit.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("tools.pvp.seasonEdit.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.pvp.seasonEdit.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="pvp-season-edit-name">
              {t("tools.pvp.seasonEdit.name")}
            </Label>

            <Input
              id="pvp-season-edit-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          {season.gameAccountId ? (
            <LinkedAccountField gameAccountId={season.gameAccountId} />
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="pvp-season-edit-server">
                {t("tools.pvp.seasonEdit.gameServer")}
              </Label>

              <Select
                value={gameServer}
                onValueChange={(value) => setOwnServer(value as GameServer)}
              >
                <SelectTrigger id="pvp-season-edit-server">
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {GAME_SERVERS.map((server) => (
                    <SelectItem key={server} value={server}>
                      {GAME_SERVER_NAMES[server]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="pvp-season-edit-number">
              {t("tools.pvp.seasonEdit.seasonNumber")}
            </Label>

            <Select
              value={seasonNumber?.toString() ?? ""}
              onValueChange={(value) =>
                setPickedSeason(Number(value) as PVPSeasonNumber)
              }
            >
              <SelectTrigger id="pvp-season-edit-number">
                <SelectValue
                  placeholder={t("tools.pvp.season.selectSeasonNumber")}
                />
              </SelectTrigger>

              <SelectContent>
                {getPvpSeasonsForServer(gameServer).map((number) => (
                  <SelectItem key={number} value={number.toString()}>
                    {number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={() => void handleSave()}
            disabled={!name.trim() || !seasonNumber || isSaving}
          >
            {isSaving ? t("common.saving") : t("tools.pvp.seasonEdit.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
