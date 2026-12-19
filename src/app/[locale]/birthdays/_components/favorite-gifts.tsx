"use client";

import { useLocale, useTranslations } from "next-intl";
import type { BirthdayGiftPreference } from "@/app/[locale]/birthdays/_components/birthdays-view";
import giftAdoredImage from "@/assets/images/gift_adored.png";
import giftLikedImage from "@/assets/images/gift_liked.png";
import giftLovedImage from "@/assets/images/gift_loved.png";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { buildItemIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

const PREFERENCE_ICONS = {
  adored: giftAdoredImage.src,
  loved: giftLovedImage.src,
  liked: giftLikedImage.src,
} as const;

const SIZE_CLASSES = {
  sm: {
    tile: "size-9",
    badge: "-top-1 -right-1 size-4",
    more: "text-xs",
  },
  lg: {
    tile: "size-12",
    badge: "-top-1 -right-1 size-4",
    more: "text-sm",
  },
} as const;

type FavoriteGiftsProps = {
  gifts: BirthdayGiftPreference[];
  limit: number;
  size: keyof typeof SIZE_CLASSES;
  className?: string;
};

type GiftRowProps = {
  gift: BirthdayGiftPreference;
  name: string;
};

function localizedGiftName(gift: BirthdayGiftPreference, locale: string) {
  if (locale === "ja") {
    return gift.nameJP || gift.name;
  }

  return gift.name;
}

function GiftRow({ gift, name }: GiftRowProps) {
  const t = useTranslations();

  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="relative flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/60">
        <img
          src={buildItemIconUrl(gift.iconName)}
          alt=""
          className="size-full object-contain"
        />

        <img
          src={PREFERENCE_ICONS[gift.preference]}
          alt={t(`tools.students.detail.gifts.${gift.preference}`)}
          className="absolute -top-1 -right-1 size-4"
        />
      </span>

      <span className="min-w-0 truncate">{name}</span>
    </li>
  );
}

export function FavoriteGifts({
  gifts,
  limit,
  size,
  className,
}: FavoriteGiftsProps) {
  const t = useTranslations();

  const locale = useLocale();

  if (gifts.length === 0) {
    return null;
  }

  const sizeClasses = SIZE_CLASSES[size];
  const hiddenCount = gifts.length - limit;
  const moreLabel = t("tools.birthdays.today.moreGifts", {
    count: hiddenCount,
  });

  return (
    <ul className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {gifts.slice(0, limit).map((gift) => {
        const name = localizedGiftName(gift, locale);

        return (
          <li
            key={`${gift.preference}-${gift.id}`}
            title={name}
            className={cn(
              "relative flex items-center justify-center rounded-md border bg-muted/60",
              sizeClasses.tile,
            )}
          >
            <img
              src={buildItemIconUrl(gift.iconName)}
              alt={name}
              className="size-full object-contain"
            />

            <img
              src={PREFERENCE_ICONS[gift.preference]}
              alt={t(`tools.students.detail.gifts.${gift.preference}`)}
              className={cn("absolute", sizeClasses.badge)}
            />
          </li>
        );
      })}

      {hiddenCount > 0 && (
        <li>
          <Popover>
            <PopoverTrigger
              aria-label={moreLabel}
              className={cn(
                "rounded-md px-1.5 py-1 font-semibold text-muted-foreground tabular-nums transition-colors hover:bg-accent hover:text-foreground",
                sizeClasses.more,
              )}
            >
              +{hiddenCount}
            </PopoverTrigger>

            <PopoverContent
              aria-label={moreLabel}
              className="max-h-(--radix-popover-content-available-height) w-auto max-w-72 overflow-y-auto p-2"
            >
              <ul className="flex flex-col gap-1">
                {gifts.slice(limit).map((gift) => (
                  <GiftRow
                    key={`${gift.preference}-${gift.id}`}
                    gift={gift}
                    name={localizedGiftName(gift, locale)}
                  />
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        </li>
      )}
    </ul>
  );
}
