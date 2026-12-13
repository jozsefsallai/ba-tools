import { NextResponse } from "next/server";
import { updateGameBannerGroupSchema } from "@/lib/admin/game-banner-schemas";
import { jsonError, parseJsonBody } from "@/lib/admin/route-helpers.server";
import { requireContentManager } from "@/lib/auth/require-role";
import { db } from "@/lib/db";
import { onGameBannersChanged } from "@/lib/game-banners.server";

export const runtime = "nodejs";

export async function PATCH(req: Request) {
  const { error } = await requireContentManager();

  if (error) {
    return error;
  }

  const { data, error: bodyError } = await parseJsonBody(
    req,
    updateGameBannerGroupSchema,
  );

  if (bodyError) {
    return bodyError;
  }

  const { oldStartDate, oldEndDate, newStartDate, newEndDate } = data;
  const oldStart = new Date(oldStartDate);
  const oldEnd = new Date(oldEndDate);
  const newStart = new Date(newStartDate);
  const newEnd = new Date(newEndDate);

  if (newEnd <= newStart) {
    return jsonError("endDate must be after startDate", 400);
  }

  const result = await db.gameBanner.updateMany({
    where: {
      startDate: oldStart,
      endDate: oldEnd,
    },
    data: {
      startDate: newStart,
      endDate: newEnd,
    },
  });

  onGameBannersChanged();

  return NextResponse.json({
    ok: true,
    updatedCount: result.count,
    startDate: newStart.toISOString(),
    endDate: newEnd.toISOString(),
  });
}
