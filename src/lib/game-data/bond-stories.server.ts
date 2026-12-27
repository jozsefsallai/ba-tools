import { db } from "../db";
import type {
  BondStoryEpisodeData,
  ExtractBondStoriesResult,
} from "./contract";
import { requireGlobal } from "./require-global";

export type SaveBondStoriesResult = {
  students: number;
  episodes: number;
};

export function toBondStoryRow(episode: BondStoryEpisodeData) {
  return {
    id: episode.id,
    studentId: episode.studentId,
    episode: episode.episode,
    bondRank: episode.favorRank,
    title: episode.titles.en ?? null,
    titleJP: episode.titles.jp ?? null,
    titleKR: episode.titles.kr ?? null,
    titleTW: episode.titles.tw ?? null,
    titleTH: episode.titles.th ?? null,
    isReleasedGlobal: episode.isReleasedGlobal,
    unlocksMemorialLobby: episode.unlocksMemoryLobby,
    unlocksBondGear: episode.unlocksBondGear,
  };
}

export async function saveBondStories(
  result: ExtractBondStoriesResult,
): Promise<SaveBondStoriesResult> {
  requireGlobal(result.gameVersion.global, result.warnings);

  const studentIds = [
    ...new Set(result.episodes.map((e) => e.studentId)),
  ];

  await db.$transaction([
    db.studentBondStory.deleteMany({
      where: {
        studentId: {
          in: studentIds,
        },
      },
    }),

    db.studentBondStory.createMany({
      data: result.episodes.map(toBondStoryRow),
    }),
  ]);

  return {
    students: studentIds.length,
    episodes: result.episodes.length,
  };
}
