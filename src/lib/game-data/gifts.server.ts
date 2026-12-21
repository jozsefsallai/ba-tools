import type { Gift } from "~prisma";
import type { RawStudentData } from "../../trigger/lib/common";
import { db } from "../db";
import type { GiftData } from "./contract";

const COMMON_FAVOR_ITEM_TAGS = [
  "BC",
  "Bc",
  "ew",
];

// The gifts every student loves have both.
const LOVED_BY_EVERYONE_TAGS = [
  "BC",
  "Bc",
];

export type StudentFavorTags = Pick<
  RawStudentData,
  "FavorItemTags" | "FavorItemUniqueTags"
>;

export type FavorGifts = {
  adored: number[];
  loved: number[];
  liked: number[];
};

export function sortGiftsByPreference(
  gifts: Pick<GiftData, "id" | "tags">[],
  student: StudentFavorTags,
): FavorGifts {
  const adored: number[] = [];
  const loved: number[] = [];
  const liked: number[] = [];

  const allTags = [
    ...student.FavorItemTags,
    ...student.FavorItemUniqueTags,
    ...COMMON_FAVOR_ITEM_TAGS,
  ];

  for (const gift of gifts) {
    const commonTagCount = gift.tags.filter((tag) =>
      COMMON_FAVOR_ITEM_TAGS.includes(tag),
    ).length;

    const matchingTags = gift.tags.filter((tag) => allTags.includes(tag));
    const favorGrade = Math.min(matchingTags.length, 3);

    if (favorGrade - commonTagCount <= 0) {
      continue;
    }

    switch (favorGrade) {
      case 1:
        liked.push(gift.id);
        break;

      case 2:
        loved.push(gift.id);
        break;

      case 3:
        adored.push(gift.id);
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

export async function saveFavorGifts(
  studentId: string,
  { adored, loved, liked }: FavorGifts,
) {
  await db.student.update({
    where: {
      id: studentId,
    },
    data: {
      giftsAdored: connectGifts(adored),
      giftsLoved: connectGifts(loved),
      giftsLiked: connectGifts(liked),
    },
  });
}

/** Gifts Global doesn't have yet are saved with their Japanese texts. */
export function toGiftRow(gift: GiftData): Omit<Gift, "isLovedByEveryone"> {
  const nameJP = gift.names.jp ?? "";
  const descriptionJP = gift.descriptions.jp ?? "";

  return {
    id: gift.id,
    name: gift.names.en ?? nameJP,
    nameJP,
    description: gift.descriptions.en ?? descriptionJP,
    descriptionJP,
    iconName: gift.iconName.toLowerCase(),
    rarity: gift.rarity,
    expValue: gift.expValue,
  };
}

export async function saveGift(gift: GiftData) {
  const row = toGiftRow(gift);

  await db.gift.upsert({
    where: {
      id: row.id,
    },
    create: {
      ...row,
      isLovedByEveryone: LOVED_BY_EVERYONE_TAGS.every((tag) =>
        gift.tags.includes(tag),
      ),
    },
    update: row,
  });
}
