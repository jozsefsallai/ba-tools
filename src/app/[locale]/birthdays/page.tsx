import { getLocale, getTranslations } from "next-intl/server";
import {
  type BirthdayGiftPreference,
  BirthdaysView,
} from "@/app/[locale]/birthdays/_components/birthdays-view";
import { db } from "@/lib/db";
import { getCardMetadata } from "@/lib/og-metadata.server";

const PREFERENCE_ORDER = {
  adored: 0,
  loved: 1,
  liked: 2,
} as const;

const RARITY_ORDER = {
  SSR: 0,
  SR: 1,
  R: 2,
  N: 3,
} as const;

const GIFT_SELECT = {
  id: true,
  iconName: true,
  name: true,
  nameJP: true,
  rarity: true,
} as const;

export async function generateMetadata() {
  return getCardMetadata("birthdays", await getLocale());
}

export default async function BirthdaysPage() {
  const t = await getTranslations();

  const studentsWithGiftPreferences = await db.student.findMany({
    select: {
      id: true,
      giftsAdored: {
        select: GIFT_SELECT,
      },
      giftsLoved: {
        select: GIFT_SELECT,
      },
      giftsLiked: {
        select: GIFT_SELECT,
      },
    },
  });

  const favoriteGiftsByStudentId: Record<string, BirthdayGiftPreference[]> = {};

  for (const student of studentsWithGiftPreferences) {
    const gifts = [
      ...student.giftsAdored.map((gift) => ({
        ...gift,
        preference: "adored" as const,
      })),
      ...student.giftsLoved.map((gift) => ({
        ...gift,
        preference: "loved" as const,
      })),
      ...student.giftsLiked.map((gift) => ({
        ...gift,
        preference: "liked" as const,
      })),
    ];

    favoriteGiftsByStudentId[student.id] = gifts.sort((a, b) => {
      const rarityDiff = RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity];

      if (rarityDiff !== 0) {
        return rarityDiff;
      }

      const preferenceDiff =
        PREFERENCE_ORDER[a.preference] - PREFERENCE_ORDER[b.preference];

      if (preferenceDiff !== 0) {
        return preferenceDiff;
      }

      return a.id - b.id;
    });
  }

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-bold">{t("tools.birthdays.title")}</h1>

        <p className="text-sm text-muted-foreground">
          {t("tools.birthdays.description")}
        </p>
      </div>

      <BirthdaysView favoriteGiftsByStudentId={favoriteGiftsByStudentId} />
    </div>
  );
}
