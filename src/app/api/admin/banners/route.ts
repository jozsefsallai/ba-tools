import { NextResponse } from "next/server";
import { createGameBannerSchema } from "@/lib/admin/game-banner-schemas";
import { jsonError, parseJsonBody } from "@/lib/admin/route-helpers.server";
import { serializeGameBanner } from "@/lib/admin/serialize-game-banner";
import { requireContentManager } from "@/lib/auth/require-role";
import { db } from "@/lib/db";
import { onGameBannersChanged } from "@/lib/game-banners.server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { error } = await requireContentManager();

  if (error) {
    return error;
  }

  const { data, error: bodyError } = await parseJsonBody(
    req,
    createGameBannerSchema,
  );

  if (bodyError) {
    return bodyError;
  }

  const startDate = new Date(data.startDate);
  const endDate = new Date(data.endDate);

  if (endDate <= startDate) {
    return jsonError("endDate must be after startDate", 400);
  }

  const students = await db.student.findMany({
    where: {
      id: {
        in: data.pickupStudentIds,
      },
    },
  });

  if (students.length !== data.pickupStudentIds.length) {
    return jsonError("One or more pickup students were not found", 400);
  }

  const banner = await db.gameBanner.create({
    data: {
      name: data.name ?? null,
      startDate,
      endDate,
      freePulls: data.freePulls,
      isSelectablePickup: data.isSelectablePickup,
      pickupStudents: {
        connect: data.pickupStudentIds.map((id) => ({
          id,
        })),
      },
    },
    include: {
      pickupStudents: true,
    },
  });

  onGameBannersChanged();

  return NextResponse.json(serializeGameBanner(banner), {
    status: 201,
  });
}
