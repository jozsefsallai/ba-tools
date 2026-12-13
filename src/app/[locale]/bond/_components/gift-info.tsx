"use client";

import Image, { type StaticImageData } from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type {
  GiftWithStudents,
  StudentWithGifts,
} from "@/app/[locale]/bond/_lib/types";
import giftAdoredImage from "@/assets/images/gift_adored.png";
import giftLikedImage from "@/assets/images/gift_liked.png";
import giftLovedImage from "@/assets/images/gift_loved.png";
import giftNormalImage from "@/assets/images/gift_normal.png";
import { ItemCard } from "@/components/common/item-card";
import { StudentCard } from "@/components/common/student-card";
import {
  type GiftAffinity,
  getGiftAffinity,
  getGiftExpValue,
} from "@/lib/bond/gift-utils";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { cn } from "@/lib/utils";
import type { Gift } from "~prisma";

export const GIFT_AFFINITY_IMAGES: Record<GiftAffinity, StaticImageData> = {
  adored: giftAdoredImage,
  loved: giftLovedImage,
  liked: giftLikedImage,
  normal: giftNormalImage,
};

export const GIFT_AFFINITY_LABEL_KEYS = {
  adored: "tools.bond.item.adored",
  loved: "tools.bond.item.loved",
  liked: "tools.bond.item.liked",
  normal: "tools.bond.item.normal",
} as const satisfies Record<GiftAffinity, string>;

type GiftAffinityIconProps = {
  gift: GiftWithStudents;
  student: StudentWithGifts;
  className?: string;
};

type PreferenceGroupProps = {
  image: StaticImageData;
  imageAlt: string;
  title: string;
  students: LayoutStudent[];
};

export function getGiftName(
  gift: Pick<Gift, "name" | "nameJP">,
  locale: string,
) {
  if (locale === "ja") {
    return gift.nameJP || gift.name;
  }

  return gift.name;
}

function getGiftDescription(
  gift: Pick<Gift, "description" | "descriptionJP">,
  locale: string,
) {
  if (locale === "ja") {
    return gift.descriptionJP || gift.description;
  }

  return gift.description;
}

function PreferenceGroup({
  image,
  imageAlt,
  title,
  students,
}: PreferenceGroupProps) {
  if (students.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="font-semibold flex gap-2 items-center">
        <Image src={image} alt={imageAlt} className="size-6" />

        {title}
      </div>

      <div className="flex flex-wrap gap-2">
        {students.map((student) => (
          <div
            key={student.id}
            style={{
              zoom: 0.6,
            }}
            title={student.name}
          >
            <StudentCard student={student} noDisplayRole />
          </div>
        ))}
      </div>
    </div>
  );
}

export function GiftItemCard({ gift }: { gift: GiftWithStudents }) {
  const locale = useLocale();

  const giftName = getGiftName(gift, locale);
  const giftDescription = getGiftDescription(gift, locale);

  return (
    <ItemCard
      name={giftName}
      iconName={gift.iconName}
      description={giftDescription}
      rarity={gift.rarity}
      displayName={false}
      className="cursor-pointer"
    />
  );
}

export function GiftInfo({ gift }: { gift: GiftWithStudents }) {
  const t = useTranslations();

  const locale = useLocale();

  const giftName = getGiftName(gift, locale);
  const giftDescription = getGiftDescription(gift, locale);

  // Universally loved gifts worth 60 EXP are adored by everyone
  const isUniversallyAdored = gift.expValue === 60;

  return (
    <div
      className={cn("flex flex-col gap-4 p-4", {
        "bg-yellow-500/10": gift.rarity === "SR",
        "bg-purple-500/10": gift.rarity === "SSR",
      })}
    >
      <div className="text-lg font-bold">{giftName}</div>

      {giftDescription && (
        <div className="text-sm text-muted-foreground">{giftDescription}</div>
      )}

      {gift.isLovedByEveryone && (
        <div className="flex gap-2 items-center justify-center">
          <Image
            src={isUniversallyAdored ? giftAdoredImage : giftLovedImage}
            alt={
              isUniversallyAdored
                ? t("tools.bond.item.adored")
                : t("tools.bond.item.loved")
            }
            className="size-6"
          />

          {t.rich("tools.bond.item.universal", {
            strong: (children) => <strong>{children}</strong>,
            expValue: gift.expValue,
            exp: (isUniversallyAdored ? 4 : 3) * gift.expValue,
          })}
        </div>
      )}

      <PreferenceGroup
        image={giftAdoredImage}
        imageAlt={t("tools.bond.item.adored")}
        title={t("tools.bond.item.adoredBy", {
          exp: 4 * gift.expValue,
        })}
        students={gift.adoredBy}
      />

      <PreferenceGroup
        image={giftLovedImage}
        imageAlt={t("tools.bond.item.loved")}
        title={t("tools.bond.item.lovedBy", {
          exp: 3 * gift.expValue,
        })}
        students={gift.lovedBy}
      />

      <PreferenceGroup
        image={giftLikedImage}
        imageAlt={t("tools.bond.item.liked")}
        title={t("tools.bond.item.likedBy", {
          exp: 2 * gift.expValue,
        })}
        students={gift.likedBy}
      />

      {!gift.isLovedByEveryone && (
        <div className="flex gap-2 items-center justify-center">
          <Image
            src={gift.rarity === "SSR" ? giftLikedImage : giftNormalImage}
            alt={gift.rarity === "SSR" ? "Liked" : "Normal"}
            className="size-6"
          />

          {t.rich("tools.bond.item.everyoneElse", {
            strong: (children) => <strong>{children}</strong>,
            exp: gift.rarity === "SSR" ? gift.expValue * 2 : gift.expValue,
          })}
        </div>
      )}
    </div>
  );
}

export function GiftAffinityIcon({
  gift,
  student,
  className = "size-6 shrink-0",
}: GiftAffinityIconProps) {
  const t = useTranslations();

  const affinity = getGiftAffinity(gift, student);

  // SSR gifts give double EXP even to students without a preference, so they show the liked icon
  const image =
    affinity === "normal" && gift.rarity === "SSR"
      ? giftLikedImage
      : GIFT_AFFINITY_IMAGES[affinity];

  return (
    <Image
      src={image}
      alt={t(GIFT_AFFINITY_LABEL_KEYS[affinity])}
      className={className}
      title={`${getGiftExpValue(gift, student)} EXP`}
    />
  );
}
