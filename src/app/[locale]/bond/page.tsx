import { HelpCircleIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { BondView } from "@/app/[locale]/bond/_components/bond-view";
import { InventoryTip } from "@/app/[locale]/bond/_components/inventory-tip";
import type {
  GiftWithStudents,
  StudentWithGifts,
} from "@/app/[locale]/bond/_lib/types";
import { DirtyStateTrackerProvider } from "@/components/providers/dirty-state-tracker-provider";
import { HelpSheet } from "@/components/sheets/help-sheet";
import { Button } from "@/components/ui/button";
import { isGiftChoiceBox } from "@/lib/bond/scanned-gifts";
import { getScanItems } from "@/lib/data/scan-items.server";
import { db } from "@/lib/db";
import { getCardMetadata } from "@/lib/og-metadata.server";
import type { Gift, Student } from "~prisma";

const ID_SELECT = {
  select: {
    id: true,
  },
} as const;

function resolveByIds<K, V>(
  refs: {
    id: K;
  }[],
  map: Map<K, V>,
) {
  return refs
    .map((ref) => map.get(ref.id))
    .filter((value): value is V => !!value);
}

export async function generateMetadata() {
  return getCardMetadata("bond", await getLocale());
}

export default async function BondPage() {
  const t = await getTranslations();

  const students = await db.student.findMany({
    orderBy: {
      name: "asc",
    },
    include: {
      giftsAdored: ID_SELECT,
      giftsLoved: ID_SELECT,
      giftsLiked: ID_SELECT,
    },
  });

  const gifts = await db.gift.findMany({
    include: {
      adoredBy: ID_SELECT,
      lovedBy: ID_SELECT,
      likedBy: ID_SELECT,
    },
    orderBy: {
      id: "asc",
    },
  });

  const studentMap = new Map<string, Student>(
    students.map((student) => [
      student.id,
      student,
    ]),
  );

  const giftMap = new Map<number, Gift>(
    gifts.map((gift) => [
      gift.id,
      gift,
    ]),
  );

  const scanItems = (await getScanItems()).filter(
    (item) =>
      isGiftChoiceBox(item) ||
      (item.group === "gifts" && giftMap.has(item.itemId)),
  );

  const studentsWithGifts: StudentWithGifts[] = students.map((student) => ({
    ...student,
    giftsAdored: resolveByIds(student.giftsAdored, giftMap),
    giftsLoved: resolveByIds(student.giftsLoved, giftMap),
    giftsLiked: resolveByIds(student.giftsLiked, giftMap),
  }));

  const giftsWithStudents: GiftWithStudents[] = gifts.map((gift) => ({
    ...gift,
    adoredBy: resolveByIds(gift.adoredBy, studentMap),
    lovedBy: resolveByIds(gift.lovedBy, studentMap),
    likedBy: resolveByIds(gift.likedBy, studentMap),
  }));

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <div className="flex gap-2 items-center">
          <h1 className="text-xl font-bold">{t("tools.bond.title")}</h1>

          <HelpSheet document="bond">
            <Button variant="ghost">
              <HelpCircleIcon />
            </Button>
          </HelpSheet>
        </div>

        <p>{t("tools.bond.description")}</p>

        <InventoryTip />
      </div>

      <Suspense>
        <DirtyStateTrackerProvider loggedInOnly>
          <BondView
            students={studentsWithGifts}
            gifts={giftsWithStudents}
            scanItems={scanItems}
          />
        </DirtyStateTrackerProvider>
      </Suspense>
    </div>
  );
}
