import type { StaticImageData } from "next/image";
import binahImage from "@/assets/images/raid/binah.png";
import chesedImage from "@/assets/images/raid/chesed.png";
import chokmahImage from "@/assets/images/raid/chokmah.png";
import drumbarkaImage from "@/assets/images/raid/drumbarka.png";
import geburahImage from "@/assets/images/raid/geburah.png";
import gozImage from "@/assets/images/raid/goz.png";
import gregoriusImage from "@/assets/images/raid/gregorius.png";
import hieronymusImage from "@/assets/images/raid/hieronymus.png";
import hodImage from "@/assets/images/raid/hod.png";
import hovercraftImage from "@/assets/images/raid/hovercraft.png";
import kaitenImage from "@/assets/images/raid/kaiten.png";
import kurokageImage from "@/assets/images/raid/kurokage.png";
import nightmareTrainImage from "@/assets/images/raid/nightmare_train.png";
import perorodzillaImage from "@/assets/images/raid/perorodzilla.png";
import shirokuroImage from "@/assets/images/raid/shirokuro.png";
import theFuryOfSetImage from "@/assets/images/raid/the_fury_of_set.png";
import timeAttackDefenseImage from "@/assets/images/raid/timeattack_defense.webp";
import timeAttackDestructionImage from "@/assets/images/raid/timeattack_destruction.webp";
import timeAttackEscortImage from "@/assets/images/raid/timeattack_escort.webp";
import timeAttackShootingImage from "@/assets/images/raid/timeattack_shooting.webp";
import tipharethImage from "@/assets/images/raid/tiphareth.png";
import yesodImage from "@/assets/images/raid/yesod.png";

import { getRoadmapRaidBoss } from "@/lib/raid-info";
import type { RoadmapRaidItem } from "@/lib/roadmap/types";

import type {
  MultiFloorRaidBoss,
  RaidBoss,
  RaidType,
  TimeAttackDungeonType,
} from "~prisma";

const RAID_BOSS_IMAGES: Record<RaidBoss, StaticImageData> = {
  Binah: binahImage,
  Chesed: chesedImage,
  ShiroKuro: shirokuroImage,
  Hieronymus: hieronymusImage,
  KAITEN: kaitenImage,
  Perorodzilla: perorodzillaImage,
  Hod: hodImage,
  Goz: gozImage,
  Gregorius: gregoriusImage,
  Hovercraft: hovercraftImage,
  Kurokage: kurokageImage,
  Geburah: geburahImage,
  Yesod: yesodImage,
  Drumbarka: drumbarkaImage,
  NightmareTrain: nightmareTrainImage,
};

const MULTI_FLOOR_RAID_BOSS_IMAGES: Record<
  MultiFloorRaidBoss,
  StaticImageData
> = {
  TheFuryOfSet: theFuryOfSetImage,
  Chokmah: chokmahImage,
  Tiphareth: tipharethImage,
};

const TIME_ATTACK_DUNGEON_IMAGES: Record<
  TimeAttackDungeonType,
  StaticImageData
> = {
  Defense: timeAttackDefenseImage,
  Shooting: timeAttackShootingImage,
  Destruction: timeAttackDestructionImage,
  Escort: timeAttackEscortImage,
};

export type RaidArt = {
  image: StaticImageData;
  shape: "wide" | "square";
};

function artFrom<K extends string>(
  images: Record<K, StaticImageData>,
  boss: string,
  shape: RaidArt["shape"],
): RaidArt | null {
  const image = images[boss as K];

  return image
    ? {
        image,
        shape,
      }
    : null;
}

export function getRaidArt(
  type: RaidType,
  boss?: string | null,
): RaidArt | null {
  if (!boss) {
    return null;
  }

  switch (type) {
    case "Raid":
    case "EliminateRaid":
      return artFrom(RAID_BOSS_IMAGES, boss, "wide");
    case "MultiFloorRaid":
      return artFrom(MULTI_FLOOR_RAID_BOSS_IMAGES, boss, "wide");
    case "TimeAttackDungeon":
      return artFrom(TIME_ATTACK_DUNGEON_IMAGES, boss, "square");
    case "WorldRaid":
      return null;
  }
}

export function getRaidImage(item: RoadmapRaidItem): RaidArt | null {
  return getRaidArt(item.type, getRoadmapRaidBoss(item));
}
