import { BossEmblem } from "@/app/api/emblem/_components/boss-emblem";
import {
  createEmblemResponse,
  emblemError,
} from "@/app/api/emblem/_lib/response";
import {
  BOSS_EMBLEM_RARITIES,
  VALID_BOSS_EMBLEM_COMBINATIONS,
} from "@/lib/emblems";
import { makeEmblem, processTrailingPart } from "@/lib/emblems.server";

type RouteParams = {
  name: string;
  terrain: string;
  rarity: string;
};

export async function GET(
  _req: Request,
  {
    params,
  }: {
    params: Promise<RouteParams>;
  },
) {
  const {
    name: rawName,
    terrain: rawTerrain,
    rarity: rawRarity,
  } = await params;

  const bossData = VALID_BOSS_EMBLEM_COMBINATIONS.find(
    (combo) =>
      combo.name.toLowerCase() === rawName.toLowerCase() &&
      combo.terrain.toLowerCase() === rawTerrain.toLowerCase(),
  );

  if (!bossData) {
    return emblemError("Invalid boss emblem.", 400);
  }

  const { content: rarity, isPng: png, width } = processTrailingPart(rawRarity);

  const rarityData = BOSS_EMBLEM_RARITIES.find(
    (r) => r.id.toLowerCase() === rarity.toLowerCase(),
  );

  if (!rarityData) {
    return emblemError("Invalid boss emblem rarity.", 400);
  }

  const output = await makeEmblem(
    <BossEmblem
      name={bossData.name}
      terrain={bossData.terrain}
      rarity={rarityData.id}
    />,
    png,
    width,
  );

  return createEmblemResponse(output, png);
}
