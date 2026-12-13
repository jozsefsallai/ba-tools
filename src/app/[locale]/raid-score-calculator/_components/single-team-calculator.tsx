"use client";

import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  clearTimeToRaidScore,
  parseTimeString,
  type RaidDifficultyData,
  type RaidDuration,
  raidScoreToClearTime,
  secsToTimeString,
} from "@/lib/raids";

export type SingleTeamCalculatorProps = {
  duration: RaidDuration;
  difficulty: RaidDifficultyData;
};

// Reads "sec", "sec.ms" or "min:sec.ms"; null when it isn't a time
export function SingleTeamCalculator({
  duration,
  difficulty,
}: SingleTeamCalculatorProps) {
  const t = useTranslations();

  const [clearTime, setClearTime] = useState<string>("");
  const [remainingTime, setRemainingTime] = useState<string>("");
  const [raidScore, setRaidScore] = useState<string>("");

  const handleClearTimeChange = useCallback(
    (newClearTime: string) => {
      setClearTime(newClearTime);

      const clearTimeSecs = parseTimeString(newClearTime);

      if (clearTimeSecs === null) {
        return;
      }

      const newRemainingTimeSecs = duration - clearTimeSecs;

      if (newRemainingTimeSecs >= 0) {
        setRemainingTime(secsToTimeString(newRemainingTimeSecs));
      }

      const raidScore = clearTimeToRaidScore(
        clearTimeSecs,
        duration,
        difficulty,
      );

      if (raidScore === null) {
        return;
      }

      setRaidScore(raidScore.toLocaleString("en-US"));
    },
    [
      duration,
      difficulty,
    ],
  );

  const handleRemainingTimeChange = useCallback(
    (newRemainingTime: string) => {
      setRemainingTime(newRemainingTime);

      const remainingTimeSecs = parseTimeString(newRemainingTime);

      if (remainingTimeSecs === null) {
        return;
      }

      const clearTimeSecs = duration - remainingTimeSecs;

      setClearTime(secsToTimeString(clearTimeSecs));

      const raidScore = clearTimeToRaidScore(
        clearTimeSecs,
        duration,
        difficulty,
      );

      if (raidScore === null) {
        return;
      }

      setRaidScore(raidScore.toLocaleString("en-US"));
    },
    [
      duration,
      difficulty,
    ],
  );

  const handleRaidScoreChange = useCallback(
    (newRaidScore: string) => {
      setRaidScore(newRaidScore);

      const parsedRaidScore = Number.parseInt(
        newRaidScore.replace(/,/g, ""),
        10,
      );

      if (Number.isNaN(parsedRaidScore)) {
        return;
      }

      const clearTimeSecs = raidScoreToClearTime(
        parsedRaidScore,
        duration,
        difficulty,
      );

      setClearTime(secsToTimeString(clearTimeSecs));

      const remainingTimeSecs = duration - clearTimeSecs;

      if (remainingTimeSecs >= 0) {
        setRemainingTime(secsToTimeString(remainingTimeSecs));
      }
    },
    [
      duration,
      difficulty,
    ],
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="clearTime">
          {t("tools.raidScore.mode.single.clearTime.label")}
        </Label>

        <Input
          id="clearTime"
          placeholder={t("tools.raidScore.mode.single.clearTime.placeholder")}
          value={clearTime}
          onChange={(e) => handleClearTimeChange(e.target.value)}
        />

        <div className="text-xs text-muted-foreground">
          {t("tools.raidScore.mode.single.clearTime.hint")}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="remainingTime">
          {t("tools.raidScore.mode.single.remainingTime.label")}
        </Label>

        <Input
          id="remainingTime"
          placeholder={t(
            "tools.raidScore.mode.single.remainingTime.placeholder",
          )}
          value={remainingTime}
          onChange={(e) => handleRemainingTimeChange(e.target.value)}
        />

        <div className="text-xs text-muted-foreground">
          {t("tools.raidScore.mode.single.remainingTime.hint")}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="raidScore">
          {t("tools.raidScore.mode.single.score.label")}
        </Label>

        <Input
          id="raidScore"
          placeholder={t("tools.raidScore.mode.single.score.placeholder")}
          value={raidScore}
          onChange={(e) => handleRaidScoreChange(e.target.value)}
        />

        <div className="text-xs text-muted-foreground">
          {t("tools.raidScore.mode.single.score.hint")}
        </div>
      </div>
    </div>
  );
}
