"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  clearTimeToRaidScore,
  parseTimeString,
  type RaidDifficultyData,
  type RaidDuration,
  secsToTimeString,
} from "@/lib/raids";

export type MultiTeamCalculatorProps = {
  duration: RaidDuration;
  difficulty: RaidDifficultyData;
};

// Reads "sec", "sec.ms" or "min:sec.ms"; null when it isn't a time
export function MultiTeamCalculator({
  duration,
  difficulty,
}: MultiTeamCalculatorProps) {
  const t = useTranslations();

  const [clearTimes, setClearTimes] = useState<string[]>([
    "",
  ]);

  const handleAddClearTime = useCallback(() => {
    setClearTimes((prev) => [
      ...prev,
      "",
    ]);
  }, []);

  const handleClearTimeChange = useCallback(
    (index: number, newClearTime: string) => {
      setClearTimes((prev) => {
        const newClearTimes = [
          ...prev,
        ];

        newClearTimes[index] = newClearTime;

        return newClearTimes;
      });
    },
    [],
  );

  const handleRemoveClearTime = useCallback((index: number) => {
    setClearTimes((prev) => {
      const newClearTimes = [
        ...prev,
      ];

      newClearTimes.splice(index, 1);

      return newClearTimes;
    });
  }, []);

  const totalSecs = useMemo(() => {
    let total = 0;

    for (const clearTime of clearTimes) {
      const secs = parseTimeString(clearTime);

      if (secs === null) {
        return 0;
      }

      total += secs;
    }

    return total;
  }, [
    clearTimes,
  ]);

  const formattedTotalTime = useMemo(
    () => secsToTimeString(totalSecs),
    [
      totalSecs,
    ],
  );

  const score = useMemo(() => {
    return clearTimeToRaidScore(totalSecs, duration, difficulty) ?? 0;
  }, [
    totalSecs,
    duration,
    difficulty,
  ]);

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-col gap-1">
          <div className="text-xl font-bold text-center">
            {score.toLocaleString("en-US")}pt
          </div>

          <div className="text-center text-sm text-muted-foreground">
            <strong>{t("tools.raidScore.mode.multi.total")}</strong>{" "}
            {formattedTotalTime}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2">
        {clearTimes.map((clearTime, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <Input
              type="text"
              value={clearTime}
              onChange={(e) => handleClearTimeChange(idx, e.target.value)}
              placeholder="min:sec.ms"
            />

            <Button
              variant="destructive"
              onClick={() => handleRemoveClearTime(idx)}
            >
              <XIcon />
            </Button>
          </div>
        ))}
      </div>

      <Button onClick={handleAddClearTime}>
        <PlusIcon /> {t("tools.raidScore.mode.multi.add")}
      </Button>
    </div>
  );
}
