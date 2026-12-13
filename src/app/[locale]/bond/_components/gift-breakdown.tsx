"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { type PropsWithChildren, useMemo } from "react";
import {
  GIFT_AFFINITY_IMAGES,
  GIFT_AFFINITY_LABEL_KEYS,
} from "@/app/[locale]/bond/_components/gift-info";
import type {
  GiftWithStudents,
  StudentWithGifts,
} from "@/app/[locale]/bond/_lib/types";
import { ItemCard } from "@/components/common/item-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type GiftCounts,
  getGiftAffinity,
  getGiftBoxAffinity,
  getGiftBoxExpPerUnit,
  getGiftExpValue,
} from "@/lib/bond/gift-utils";

export type GiftBreakdownProps = PropsWithChildren<{
  gifts: GiftWithStudents[];
  allocatedCounts: GiftCounts;
  allocatedBoxCount: number;
  selectedStudent: StudentWithGifts;
  exp: number;
}>;

type GiftRowProps = {
  gift: GiftWithStudents;
  count: number;
  selectedStudent: StudentWithGifts;
};

function GiftRow({ gift, count, selectedStudent }: GiftRowProps) {
  const t = useTranslations();

  const locale = useLocale();

  const affinity = getGiftAffinity(gift, selectedStudent);
  const exp = getGiftExpValue(gift, selectedStudent);

  const isJapanese = locale === "ja";
  const giftName = isJapanese ? gift.nameJP : gift.name;
  const giftDescription = isJapanese ? gift.descriptionJP : gift.description;

  return (
    <TableRow className="table table-fixed w-full">
      <TableCell>
        <ItemCard
          name={giftName}
          iconName={gift.iconName}
          description={giftDescription}
          rarity={gift.rarity}
          displayName={false}
        />
      </TableCell>

      <TableCell>
        <div className="flex items-center gap-1">
          <Image
            src={GIFT_AFFINITY_IMAGES[affinity]}
            alt={t(GIFT_AFFINITY_LABEL_KEYS[affinity])}
            className="size-6"
          />

          {exp}
        </div>
      </TableCell>

      <TableCell>{count}</TableCell>

      <TableCell>{exp * count}</TableCell>
    </TableRow>
  );
}

export function GiftBreakdown({
  gifts,
  allocatedCounts,
  allocatedBoxCount,
  selectedStudent,
  exp,
  children,
}: GiftBreakdownProps) {
  const t = useTranslations();

  const boxAffinity = getGiftBoxAffinity(selectedStudent);
  const boxExp = getGiftBoxExpPerUnit(selectedStudent);

  const giftsWithCounts = useMemo(
    () => gifts.filter((gift) => (allocatedCounts[gift.id] ?? 0) > 0),
    [
      gifts,
      allocatedCounts,
    ],
  );

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("tools.bond.breakdown.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.bond.breakdown.description")}
          </DialogDescription>
        </DialogHeader>

        <Table>
          <TableHeader className="block">
            <TableRow className="table table-fixed w-full">
              <TableHead>{t("tools.bond.breakdown.table.gift")}</TableHead>

              <TableHead>{t("tools.bond.breakdown.table.unitExp")}</TableHead>

              <TableHead>{t("tools.bond.breakdown.table.count")}</TableHead>

              <TableHead>{t("tools.bond.breakdown.table.totalExp")}</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody className="block max-h-[400px] overflow-y-auto">
            {giftsWithCounts.map((gift) => (
              <GiftRow
                key={gift.id}
                gift={gift}
                count={allocatedCounts[gift.id] ?? 0}
                selectedStudent={selectedStudent}
              />
            ))}

            {allocatedBoxCount > 0 && (
              <TableRow className="table table-fixed w-full">
                <TableCell>
                  <ItemCard
                    name={t("tools.bond.choiceBox.name")}
                    iconName="item_icon_favor_selection"
                    description={t("tools.bond.choiceBox.description")}
                    rarity="SR"
                    displayName={false}
                  />
                </TableCell>

                <TableCell>
                  <div className="flex items-center gap-1">
                    <Image
                      src={GIFT_AFFINITY_IMAGES[boxAffinity]}
                      alt={t(GIFT_AFFINITY_LABEL_KEYS[boxAffinity])}
                      className="size-6"
                    />

                    {boxExp}
                  </div>
                </TableCell>

                <TableCell>{allocatedBoxCount}</TableCell>

                <TableCell>{allocatedBoxCount * boxExp}</TableCell>
              </TableRow>
            )}
          </TableBody>

          <TableFooter className="block">
            <TableRow className="text-lg table table-fixed w-full">
              <TableCell colSpan={3} className="text-right font-bold">
                {t("tools.bond.breakdown.total")}
              </TableCell>

              <TableCell>{exp}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>

        <DialogFooter>
          <DialogClose asChild>
            <Button>{t("tools.bond.breakdown.close")}</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
