import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logger, type Task, task } from "@trigger.dev/sdk";
import axios from "axios";

import { db } from "../lib/db";
import type { ItemRarity } from "../lib/db/client";
import { fetchStudentsData, type RawStudentData } from "./lib/common";
import { retryOnLargerMachine } from "./lib/retry";
import { type SeedGiftsPayload, seedGiftsPayload } from "./schemas";

const ITEMS_TABLE = "https://schaledb.com/data/en/items.min.json";
const ITEMS_TABLE_JP = "https://schaledb.com/data/jp/items.min.json";

const COMMON_FAVOR_ITEM_TAGS = [
  "BC",
  "Bc",
  "ew",
];

type RawItemData = {
  Category: string;
};

type RawGiftItemData = RawItemData & {
  Id: number;
  Rarity: ItemRarity;
  Quality: number;
  Tags: string[];
  Name: string;
  Desc: string;
  ExpValue: number;
  Icon: string;
};

type StudentFavorTags = Pick<
  RawStudentData,
  "PathName" | "FavorItemTags" | "FavorItemUniqueTags"
>;

async function fetchGifts(url: string) {
  const { data } = await axios.get<Record<string, RawItemData>>(url);

  for (const key in data) {
    if (data[key].Category !== "Favor") {
      delete data[key];
    }
  }

  return data as Record<string, RawGiftItemData>;
}

async function fetchGameGiftTags(
  sqlcipherKey: string | undefined,
): Promise<Map<number, string[]> | null> {
  const { listFavorItems } = await import("mx-data-sync:entry");

  if (!listFavorItems) {
    logger.warn(
      "mx-data-sync isn't bundled with this deployment, so gift tags come from SchaleDB only.",
    );

    return null;
  }

  const workDir = await mkdtemp(join(tmpdir(), "mx-data-sync-"));

  try {
    const { items } = await listFavorItems({
      sqlcipherKey,
      cacheDir: join(workDir, "cache"),
      logger,
    });

    return new Map(
      items.map((item) => [
        item.id,
        item.tags,
      ]),
    );
  } catch (err) {
    logger.warn(
      `Couldn't read gift tags from the game data, so they come from SchaleDB only: ${(err as Error).message}`,
    );

    return null;
  } finally {
    await rm(workDir, {
      recursive: true,
      force: true,
    });
  }
}

function applyGameGiftTags(
  gifts: RawGiftItemData[],
  gameTags: Map<number, string[]>,
) {
  const schaleIds = new Set(gifts.map((gift) => gift.Id));

  for (const gift of gifts) {
    const tags = gameTags.get(gift.Id);

    if (!tags) {
      logger.warn(
        `Gift ${gift.Id} (${gift.Name}) isn't in the game data; keeping SchaleDB's tags.`,
      );

      continue;
    }

    gift.Tags = tags;
  }

  for (const id of gameTags.keys()) {
    if (!schaleIds.has(id)) {
      logger.warn(
        `Gift ${id} is in the game data but not on SchaleDB yet, so it can't be added. Run this task again once SchaleDB has it.`,
      );
    }
  }
}

function sortGiftsByPreference(
  gifts: RawGiftItemData[],
  student: StudentFavorTags,
) {
  const adored: number[] = [];
  const loved: number[] = [];
  const liked: number[] = [];

  const allTags = [
    ...student.FavorItemTags,
    ...student.FavorItemUniqueTags,
    ...COMMON_FAVOR_ITEM_TAGS,
  ];

  for (const gift of gifts) {
    const commonTagCount = gift.Tags.filter((tag) =>
      COMMON_FAVOR_ITEM_TAGS.includes(tag),
    ).length;

    const matchingTags = gift.Tags.filter((tag) => allTags.includes(tag));
    const favorGrade = Math.min(matchingTags.length, 3);

    if (favorGrade - commonTagCount <= 0) {
      continue;
    }

    switch (favorGrade) {
      case 1:
        liked.push(gift.Id);
        break;

      case 2:
        loved.push(gift.Id);
        break;

      case 3:
        adored.push(gift.Id);
        break;
    }
  }

  return {
    adored,
    loved,
    liked,
  };
}

function connectGifts(ids: number[]) {
  return {
    set: ids.map((id) => ({
      id,
    })),
  };
}

async function setFavorGifts(
  allGifts: RawGiftItemData[],
  providedStudents: StudentFavorTags[] = [],
) {
  const studentsData = await fetchStudentsData();

  const tagsByStudentId = new Map<string, StudentFavorTags>();

  for (const item of Object.values(studentsData)) {
    tagsByStudentId.set(item.PathName, item);
  }

  for (const item of providedStudents) {
    tagsByStudentId.set(item.PathName, item);
  }

  const students = await db.student.findMany({
    select: {
      id: true,
      name: true,
    },
  });

  const sortedGifts = allGifts.sort((a, b) => b.ExpValue - a.ExpValue);
  const giftTags = new Set(allGifts.flatMap((gift) => gift.Tags));
  const incompleteStudents: string[] = [];

  for (const student of students) {
    const item = tagsByStudentId.get(student.id);

    if (!item) {
      logger.warn(
        `No favor tags for student ${student.id}. Pass them in the payload to set their gifts.`,
      );

      continue;
    }

    const unknownTags = item.FavorItemUniqueTags.filter(
      (tag) => !giftTags.has(tag),
    );

    if (unknownTags.length > 0) {
      incompleteStudents.push(student.id);

      logger.warn(
        `No gift has ${student.id}'s unique tags ${unknownTags.join(", ")}, so their gifts are incomplete. Run this task again once the game data or SchaleDB's items list them.`,
      );
    }

    const { adored, loved, liked } = sortGiftsByPreference(sortedGifts, item);

    await db.student.update({
      where: {
        id: student.id,
      },
      data: {
        giftsAdored: connectGifts(adored),
        giftsLoved: connectGifts(loved),
        giftsLiked: connectGifts(liked),
      },
    });

    logger.info(`Set favor gifts for student: ${student.name}`);
  }

  return incompleteStudents;
}

async function seedGifts(
  providedStudents: StudentFavorTags[] | undefined,
  sqlcipherKey: string | undefined,
) {
  const gifts = await fetchGifts(ITEMS_TABLE);
  const giftsJP = await fetchGifts(ITEMS_TABLE_JP);

  const allGifts = Object.values(gifts);

  const gameTags = await fetchGameGiftTags(sqlcipherKey);

  if (gameTags) {
    applyGameGiftTags(allGifts, gameTags);
  }

  for (const item of allGifts) {
    const giftJP = giftsJP[item.Id];

    const data = {
      name: item.Name,
      description: item.Desc,
      nameJP: giftJP?.Name ?? "",
      descriptionJP: giftJP?.Desc ?? "",
      iconName: item.Icon,
      rarity: item.Rarity,
      expValue: item.ExpValue,
    };

    const existing = await db.gift.findUnique({
      where: {
        id: item.Id,
      },
    });

    if (existing) {
      await db.gift.update({
        where: {
          id: item.Id,
        },
        data,
      });

      logger.info(`Updated gift: ${item.Name}`);
    } else {
      await db.gift.create({
        data: {
          id: item.Id,
          ...data,
        },
      });

      logger.info(`Created gift: ${item.Name}`);
    }
  }

  return setFavorGifts(allGifts, providedStudents);
}

export const seedGiftsTask: Task<
  "seed-gifts",
  SeedGiftsPayload | undefined,
  {
    incompleteStudents: string[];
  }
> = task({
  id: "seed-gifts",
  retry: retryOnLargerMachine("small-2x"),
  run: async (payload) => {
    const { students, sqlcipherKey } = seedGiftsPayload.parse(payload ?? {});
    const incompleteStudents = await seedGifts(students, sqlcipherKey);

    logger.info("Gifts seeded successfully");

    return {
      incompleteStudents,
    };
  },
});
