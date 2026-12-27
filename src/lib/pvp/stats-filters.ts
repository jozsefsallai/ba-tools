import { Storage } from "@/lib/storage";
import {
  LATEST_PVP_SEASON,
  PVP_SEASONS,
  type PVPSeasonNumber,
} from "@/lib/types";

const seasonStorage = new Storage<unknown>("pvp_stats_season");
const exclusionsStorage = new Storage<unknown>("pvp_stats_excluded_students");
const ownedAccountStorage = new Storage<unknown>("pvp_stats_owned_account");

export function readPvpStatsFilters() {
  let seasonNumber: PVPSeasonNumber = LATEST_PVP_SEASON;
  let excludedStudentIds: string[] = [];

  try {
    const season = seasonStorage.get();

    if (PVP_SEASONS.includes(season as PVPSeasonNumber)) {
      seasonNumber = season as PVPSeasonNumber;
    }
  } catch {
    // ignore
  }

  try {
    const excluded = exclusionsStorage.get();

    if (Array.isArray(excluded)) {
      excludedStudentIds = [
        ...new Set(
          excluded.filter(
            (id): id is string => typeof id === "string" && id.length > 0,
          ),
        ),
      ];
    }
  } catch {
    // ignore
  }

  return {
    seasonNumber,
    excludedStudentIds,
  };
}

export function writePvpStatsFilters(
  seasonNumber: PVPSeasonNumber,
  excludedStudentIds: string[],
) {
  try {
    seasonStorage.set(seasonNumber);
  } catch {
    // ignore
  }

  try {
    exclusionsStorage.set(excludedStudentIds);
  } catch {
    // ignore
  }
}

export function readPvpOwnedAccount() {
  try {
    const accountId = ownedAccountStorage.get();

    return typeof accountId === "string" ? accountId : null;
  } catch {
    return null;
  }
}

export function writePvpOwnedAccount(accountId: string | null) {
  try {
    if (accountId) {
      ownedAccountStorage.set(accountId);
    } else {
      ownedAccountStorage.clear();
    }
  } catch {
    // ignore
  }
}
