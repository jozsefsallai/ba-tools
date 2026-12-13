import { canonicalPvpTeam, getTeamKey, type TeamMember } from "./teamKey";

// z-score of a 95% confidence interval.
const WILSON_Z = 1.96;

export type RankingTeam = TeamMember[];

export function canonicalRankingTeam(team: RankingTeam): RankingTeam {
  return canonicalPvpTeam(team);
}

export function rankingIdentity(team: RankingTeam) {
  const canonical = canonicalRankingTeam(team);

  return {
    team: canonical,
    formationKey: getTeamKey(canonical),
  };
}

export function wilsonInterval(wins: number, total: number) {
  if (total <= 0) {
    return {
      lower: 0,
      upper: 0,
    };
  }

  const z = WILSON_Z;
  const proportion = wins / total;
  const denominator = 1 + (z * z) / total;
  const center = proportion + (z * z) / (2 * total);

  const spread =
    z *
    Math.sqrt((proportion * (1 - proportion) + (z * z) / (4 * total)) / total);

  return {
    lower: Math.max(0, (center - spread) / denominator),
    upper: Math.min(1, (center + spread) / denominator),
  };
}
