"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, useRef, useState } from "react";
import { toast } from "sonner";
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
import { track } from "@/lib/analytics/posthog.client";
import {
  GAME_SERVER_NAMES,
  GAME_SERVERS,
  type GameServer,
  getPvpSeasonsForServer,
  LATEST_PVP_SEASON_BY_SERVER,
  type PVP_SEASONS,
} from "@/lib/types";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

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
  const [gameServer, setGameServer] = useState<GameServer>("JP");

  const [seasonNumber, setSeasonNumber] = useState<number>(
    LATEST_PVP_SEASON_BY_SERVER.JP,
  );

  const [requestInProgress, setRequestInProgress] = useState(false);

  const closeRef = useRef<HTMLButtonElement>(null);

  function handleGameServerChange(server: GameServer) {
    const previousLatest = LATEST_PVP_SEASON_BY_SERVER[gameServer];
    const latest = LATEST_PVP_SEASON_BY_SERVER[server];

    setSeasonNumber((current) =>
      current === previousLatest || current > latest ? latest : current,
    );

    setGameServer(server);
  }

  async function handleCreate() {
    if (requestInProgress) {
      return;
    }

    setRequestInProgress(true);

    try {
      const seasonId = await createMutation({
        name,
        gameServer,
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
          <div className="flex items-center gap-2">
            <Label htmlFor="pvp-season-name" className="w-32 shrink-0">
              {t("tools.pvp.newSeason.seasonName")}
            </Label>

            <Input
              id="pvp-season-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <Label className="shrink-0 w-32">{t("common.gameServer")}</Label>

            <Select
              value={gameServer}
              onValueChange={(value) =>
                handleGameServerChange(value as GameServer)
              }
            >
              <SelectTrigger>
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

          <div className="flex items-center gap-2">
            <Label className="shrink-0 w-32">
              {t("tools.pvp.newSeason.seasonNumber")}
            </Label>

            <Select
              value={seasonNumber.toString()}
              onValueChange={(value) => setSeasonNumber(Number(value))}
            >
              <SelectTrigger>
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
            disabled={requestInProgress}
          >
            {t("common.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
