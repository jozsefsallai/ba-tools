"use client";

import { Howl } from "howler";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useInterval } from "usehooks-ts";
import { Hexagon } from "@/app/[locale]/railroad-puzzle-solver/_components/hexagon";
import { ResultTileArrow } from "@/app/[locale]/railroad-puzzle-solver/_components/result-tile-arrow";
import {
  puzzles,
  type RailroadPuzzlePreset,
} from "@/app/[locale]/railroad-puzzle-solver/_lib/presets";
import {
  findShortestRailPaths,
  solveRailroadPuzzle,
} from "@/app/[locale]/railroad-puzzle-solver/_lib/solver";
import type {
  RailPieceCountMap,
  RailType,
  Tile,
} from "@/app/[locale]/railroad-puzzle-solver/_lib/types";
import { getNeighbor } from "@/app/[locale]/railroad-puzzle-solver/_lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { track } from "@/lib/analytics/posthog.client";
import { clamp } from "@/lib/math";
import { cn } from "@/lib/utils";
import aobahuh from "../_assets/aobahuh.png";
import minigameCurrencyIcon from "../_assets/minigame-currency-icon.png";
import styles from "./hexagon.module.css";

const NO_RAILS: RailPieceCountMap = {
  STRAIGHT: 0,
  SLIGHTLY_CURVED: 0,
  VERY_CURVED: 0,
};

const STICKERS_PER_RAIL = 150;
const AOBA_STEP_MS = 500;

const TRAIN_START_SOUNDS = [
  "/assets/audio/Aoba_Minigame_Train_Start.ogg",
  "/assets/audio/Hikari_Minigame_Train_Start.ogg",
  "/assets/audio/Nozomi_Minigame_Train_Start.ogg",
];

type HexagonMapStyles = CSSProperties & {
  "--railroad-cell-height": string;
};

type RailCountFieldProps = {
  label: string;
  value: number;
  max: number;
  onValueChange: (value: number) => void;
};

function railCountProperties(rails: RailPieceCountMap) {
  return {
    straight_rails: rails.STRAIGHT,
    slightly_curved_rails: rails.SLIGHTLY_CURVED,
    very_curved_rails: rails.VERY_CURVED,
  };
}

function tileKey(x: number, y: number) {
  return `${y},${x}`;
}

function countRails(tiles: Tile[]): RailPieceCountMap {
  const counts = {
    ...NO_RAILS,
  };

  for (const tile of tiles) {
    if (tile.state.type === "RAIL_PIECE") {
      counts[tile.state.railType]++;
    }
  }

  return counts;
}

function isSameRailCount(a: RailPieceCountMap, b: RailPieceCountMap) {
  return (
    a.STRAIGHT === b.STRAIGHT &&
    a.SLIGHTLY_CURVED === b.SLIGHTLY_CURVED &&
    a.VERY_CURVED === b.VERY_CURVED
  );
}

function distinctRailCounts(solutions: Tile[][]) {
  const counts: RailPieceCountMap[] = [];

  for (const solution of solutions) {
    const count = countRails(solution);

    if (!counts.some((other) => isSameRailCount(other, count))) {
      counts.push(count);
    }
  }

  return counts;
}

function nextAobaCoords(aobaRail: Tile, resultMap: Map<string, Tile>) {
  if (aobaRail.state.type === "START") {
    return getNeighbor(aobaRail.x, aobaRail.y, aobaRail.state.exit);
  }

  const placedRail = resultMap.get(tileKey(aobaRail.x, aobaRail.y));

  if (!placedRail) {
    return null;
  }

  const { state } = placedRail;

  if (state.type === "RAIL_PIECE" || state.type === "STATION_RAIL_PIECE") {
    return getNeighbor(aobaRail.x, aobaRail.y, state.exit);
  }

  return null;
}

function RailCountField({
  label,
  value,
  max,
  onValueChange,
}: RailCountFieldProps) {
  return (
    <div className="flex gap-2 items-center">
      <Label>{label}</Label>

      <div className="flex gap-1 items-center">
        <Input
          type="number"
          min={0}
          max={max}
          step={1}
          value={value.toString()}
          onChange={(e) => onValueChange(Number.parseInt(e.target.value, 10))}
          className="w-16"
        />

        <div className="text-sm text-muted-foreground shrink-0">/ {max}</div>
      </div>
    </div>
  );
}

export function RailroadPuzzleView() {
  const t = useTranslations();

  const [selectedPreset, setSelectedPreset] = useState<RailroadPuzzlePreset>(
    puzzles[0],
  );

  const [railInventory, setRailInventory] =
    useState<RailPieceCountMap>(NO_RAILS);

  const [solveInstantly, setSolveInstantly] = useState(true);
  const [resultMap, setResultMap] = useState<Map<string, Tile>>(new Map());
  const [minRailConfigs, setMinRailConfigs] = useState<RailPieceCountMap[]>([]);
  const [aobaRail, setAobaRail] = useState<Tile | null>(null);
  const [railingAoba, setRailingAoba] = useState(false);
  const [howls, setHowls] = useState<Howl[]>([]);

  const railTypeLabels: Record<RailType, string> = useMemo(
    () => ({
      STRAIGHT: t("tools.railroad.railTypes.straight"),
      SLIGHTLY_CURVED: t("tools.railroad.railTypes.slightlyCurved"),
      VERY_CURVED: t("tools.railroad.railTypes.veryCurved"),
    }),
    [
      t,
    ],
  );

  const railsUsed = useMemo(() => {
    if (resultMap.size === 0) {
      return null;
    }

    return Array.from(resultMap.values()).filter(
      (tile) => tile.state.type === "RAIL_PIECE",
    ).length;
  }, [
    resultMap,
  ]);

  const flatTiles = useMemo(
    () => selectedPreset.grid.tiles.flat(),
    [
      selectedPreset,
    ],
  );

  const railTypes = Object.keys(railInventory) as RailType[];

  useEffect(() => {
    setRailInventory(selectedPreset.defaultAvailableRails);
    setResultMap(new Map());
    setMinRailConfigs([]);
  }, [
    selectedPreset,
  ]);

  useEffect(() => {
    if (!solveInstantly) {
      return;
    }

    solve("auto");
  }, [
    railInventory,
    solveInstantly,
  ]);

  useInterval(
    () => {
      if (aobaRail === null) {
        setRailingAoba(false);
        return;
      }

      if (aobaRail.state.type === "GOAL") {
        setAobaRail(null);
        setRailingAoba(false);
        return;
      }

      const nextCoords = nextAobaCoords(aobaRail, resultMap);

      const nextTile =
        nextCoords &&
        flatTiles.find(
          (tile) => tile.x === nextCoords[0] && tile.y === nextCoords[1],
        );

      if (!nextTile) {
        setAobaRail(null);
        setRailingAoba(false);
        toast.error(t("tools.railroad.toasts.aobaDerailed"));
        return;
      }

      setAobaRail(nextTile);
    },
    railingAoba ? AOBA_STEP_MS : null,
  );

  useEffect(() => {
    if (howls.length > 0) {
      return;
    }

    const loaded = TRAIN_START_SOUNDS.map(
      (src) =>
        new Howl({
          src: [
            src,
          ],
        }),
    );

    setHowls(loaded);

    return () => {
      for (const howl of loaded) {
        howl.unload();
      }

      setHowls([]);
    };
  }, []);

  function handleRailCountChange(railType: RailType, count: number): void {
    setRailInventory((prev) => ({
      ...prev,
      [railType]: count,
    }));

    setResultMap(new Map());
  }

  function solve(trigger: "button" | "auto") {
    setResultMap(new Map());

    const startedAt = performance.now();

    const result = solveRailroadPuzzle({
      grid: selectedPreset.grid,
      availableRails: railInventory,
    });

    track("railroad_puzzle_solved", {
      puzzle: selectedPreset.name,
      mode: "solve",
      trigger,
      solved: !!result,
      result_count: result ? 1 : 0,
      duration_ms: Math.round(performance.now() - startedAt),
      ...railCountProperties(railInventory),
    });

    if (!result) {
      return false;
    }

    setResultMap(
      new Map(
        result.map(
          (tile) =>
            [
              tileKey(tile.x, tile.y),
              tile,
            ] as const,
        ),
      ),
    );

    return true;
  }

  function handleSolveClick() {
    if (!solve("button")) {
      toast.error(t("tools.railroad.toasts.noSolution"));
    }
  }

  function handleGetMinimalConfigsClick() {
    setMinRailConfigs([]);

    const startedAt = performance.now();

    const solutions = findShortestRailPaths({
      grid: selectedPreset.grid,
      availableRails: selectedPreset.defaultAvailableRails,
    });

    const minResults = distinctRailCounts(solutions);

    setMinRailConfigs(minResults);

    track("railroad_puzzle_solved", {
      puzzle: selectedPreset.name,
      mode: "min_configs",
      trigger: "button",
      solved: minResults.length > 0,
      result_count: minResults.length,
      duration_ms: Math.round(performance.now() - startedAt),
      ...railCountProperties(selectedPreset.defaultAvailableRails),
    });
  }

  function startAoba() {
    if (resultMap.size === 0) {
      toast.error(t("tools.railroad.toasts.noSolutionForAoba"));
      return;
    }

    const startTile = flatTiles.find((tile) => tile.state.type === "START");

    if (!startTile) {
      setRailingAoba(false);
      toast.error(t("tools.railroad.toasts.startTileNotFound"));
      return;
    }

    setAobaRail(startTile);
    setRailingAoba(true);

    track("railroad_aoba_started", {
      puzzle: selectedPreset.name,
    });

    const randomHowl = howls[Math.floor(Math.random() * howls.length)];

    randomHowl.play();
  }

  function stopAoba() {
    setAobaRail(null);
    setRailingAoba(false);

    for (const howl of howls) {
      if (howl.playing()) {
        howl.stop();
      }
    }
  }

  return (
    <div className="flex flex-col gap-8 items-center justify-center">
      <div
        className={cn(styles.railroadMap, "max-w-full overflow-x-auto")}
        style={
          {
            "--railroad-cell-height": "75px",
          } as HexagonMapStyles
        }
      >
        <TooltipProvider>
          {selectedPreset.grid.tiles.map((row, rowIndex) => (
            <div className={styles.mapRow} key={rowIndex}>
              {row.map((tile, colIndex) => {
                const key = tileKey(colIndex, rowIndex);
                const finalTile = resultMap.get(key) ?? tile;

                return (
                  <Hexagon key={key} state={finalTile.state}>
                    <div className="flex flex-col items-center justify-center text-xs">
                      <div>{key}</div>

                      {finalTile.state.type === "START" && <div>START</div>}
                      {finalTile.state.type === "GOAL" && <div>GOAL</div>}
                      {finalTile.state.type === "STATION" && <div>STATION</div>}

                      <ResultTileArrow tile={finalTile} />
                    </div>

                    {aobaRail &&
                      aobaRail.x === colIndex &&
                      aobaRail.y === rowIndex && (
                        <div className="absolute top-5 pointer-events-none select-none">
                          <Image
                            src={aobahuh}
                            alt="Aoba"
                            className="animate-bounce"
                            width={48}
                            height={48}
                          />
                        </div>
                      )}
                  </Hexagon>
                );
              })}
            </div>
          ))}
        </TooltipProvider>
      </div>

      <div className="flex gap-4 items-center justify-between text-sm text-muted-foreground w-full">
        <div>
          <strong>{t("tools.railroad.railPiecesUsed")}</strong>{" "}
          {railsUsed ?? "..."}
        </div>

        <div>
          {railsUsed !== null && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center">
                    <Image
                      src={minigameCurrencyIcon}
                      alt="Highlander Commemorative Sticker"
                      className="w-12"
                    />

                    <span className="-ml-1">
                      {STICKERS_PER_RAIL * railsUsed}x
                    </span>
                  </div>
                </TooltipTrigger>

                <TooltipContent>
                  Highlander Commemorative Sticker
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </div>

      <Card className="w-full">
        <CardContent>
          <div className="flex flex-col gap-8 md:gap-4">
            <div className="flex gap-2 items-center">
              <Label className="shrink-0">{t("tools.railroad.map")}</Label>

              <Select
                value={selectedPreset.name}
                onValueChange={(value) => {
                  const preset = puzzles.find((p) => p.name === value);

                  if (preset) {
                    setSelectedPreset(preset);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {puzzles.map((puzzle) => (
                    <SelectItem key={puzzle.name} value={puzzle.name}>
                      {puzzle.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col md:flex-row md:flex-wrap md:gap-x-6 gap-y-4 md:items-center">
              <strong className="text-sm md:w-[150px]">
                {t("tools.railroad.usedRailPieces")}
              </strong>

              {railTypes.map((railType) => {
                const maxRails = selectedPreset.defaultAvailableRails[railType];

                return (
                  <RailCountField
                    key={railType}
                    label={railTypeLabels[railType]}
                    value={railInventory[railType]}
                    max={maxRails}
                    onValueChange={(count) =>
                      handleRailCountChange(railType, clamp(count, 0, maxRails))
                    }
                  />
                );
              })}
            </div>

            <div className="flex flex-col md:flex-row md:flex-wrap md:gap-x-6 gap-y-4 md:items-center">
              <strong className="text-sm md:w-[150px]">
                {t("tools.railroad.remainingRailPieces")}
              </strong>

              {railTypes.map((railType) => {
                const maxRails = selectedPreset.defaultAvailableRails[railType];

                return (
                  <RailCountField
                    key={railType}
                    label={railTypeLabels[railType]}
                    value={maxRails - railInventory[railType]}
                    max={maxRails}
                    onValueChange={(count) =>
                      handleRailCountChange(
                        railType,
                        clamp(maxRails - count, 0, maxRails),
                      )
                    }
                  />
                );
              })}
            </div>

            <div className="flex gap-2 items-center">
              <Switch
                id="solve-instantly"
                checked={solveInstantly}
                onCheckedChange={setSolveInstantly}
              />

              <Label htmlFor="solve-instantly">
                {t("tools.railroad.solveInstantly")}
              </Label>

              <div className="text-xs text-muted-foreground">
                {t("tools.railroad.solveInstantlyHint")}
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4 md:items-center md:justify-center">
              {aobaRail === null && (
                <Button
                  variant="outline"
                  onClick={startAoba}
                  disabled={resultMap.size === 0}
                >
                  {t("tools.railroad.launchAoba")}
                </Button>
              )}

              {aobaRail !== null && (
                <Button variant="outline" onClick={stopAoba}>
                  {t("tools.railroad.stopAoba")}
                </Button>
              )}

              <Button
                variant="outline"
                onClick={handleGetMinimalConfigsClick}
                disabled={aobaRail !== null}
              >
                {t("tools.railroad.getMinimalConfigs")}
              </Button>

              <Button onClick={handleSolveClick} disabled={aobaRail !== null}>
                {t("tools.railroad.solve")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {minRailConfigs.length > 0 && (
        <Card>
          <CardContent>
            <div className="flex flex-col gap-4">
              <div className="text-lg font-semibold">
                {t("tools.railroad.minimalConfigs", {
                  count: minRailConfigs.length,
                })}
              </div>

              <div className="flex flex-col md:flex-row flex-wrap gap-4">
                {minRailConfigs.map((config, index) => (
                  <Button
                    variant="outline"
                    onClick={() => setRailInventory(config)}
                    key={index}
                    className="h-auto p-6 font-normal"
                  >
                    <div className="flex-1 flex flex-col gap-2">
                      {(Object.keys(config) as RailType[]).map((railType) => (
                        <div className="flex gap-2 items-center" key={railType}>
                          <span className="font-medium">
                            {railTypeLabels[railType]}:
                          </span>

                          <span>{config[railType]}</span>
                        </div>
                      ))}
                    </div>
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
