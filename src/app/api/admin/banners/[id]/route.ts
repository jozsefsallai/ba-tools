import { NextResponse } from "next/server";
import { updateGameBannerSchema } from "@/lib/admin/game-banner-schemas";
import { jsonError, parseJsonBody } from "@/lib/admin/route-helpers.server";
import { serializeGameBanner } from "@/lib/admin/serialize-game-banner";
import { requireContentManager } from "@/lib/auth/require-role";
import { db } from "@/lib/db";
import { onGameBannersChanged } from "@/lib/game-banners.server";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export const runtime = "nodejs";

export async function PATCH(req: Request, context: RouteContext) {
  const { error } = await requireContentManager();

  if (error) {
    return error;
  }

  const { id } = await context.params;

  const { data, error: bodyError } = await parseJsonBody(
    req,
    updateGameBannerSchema,
  );

  if (bodyError) {
    return bodyError;
  }

  const existing = await db.gameBanner.findUnique({
    where: {
      id,
    },
  });

  if (!existing) {
    return jsonError("Banner not found", 404);
  }

  const startDate = data.startDate
    ? new Date(data.startDate)
    : existing.startDate;

  const endDate = data.endDate ? new Date(data.endDate) : existing.endDate;

  if (endDate <= startDate) {
    return jsonError("endDate must be after startDate", 400);
  }

  if (data.pickupStudentIds) {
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
  }

  const banner = await db.gameBanner.update({
    where: {
      id,
    },
    data: {
      name: data.name,
      startDate: data.startDate !== undefined ? startDate : undefined,
      endDate: data.endDate !== undefined ? endDate : undefined,
      freePulls: data.freePulls,
      isSelectablePickup: data.isSelectablePickup,
      pickupStudents: data.pickupStudentIds && {
        set: data.pickupStudentIds.map((studentId) => ({
          id: studentId,
        })),
      },
    },
    include: {
      pickupStudents: true,
    },
  });

  onGameBannersChanged();

  return NextResponse.json(serializeGameBanner(banner));
}

export async function DELETE(_req: Request, context: RouteContext) {
  const { error } = await requireContentManager();

  if (error) {
    return error;
  }

  const { id } = await context.params;

  const existing = await db.gameBanner.findUnique({
    where: {
      id,
    },
  });

  if (!existing) {
    return jsonError("Banner not found", 404);
  }

  await db.gameBanner.delete({
    where: {
      id,
    },
  });

  onGameBannersChanged();

  return NextResponse.json({
    ok: true,
  });
}
