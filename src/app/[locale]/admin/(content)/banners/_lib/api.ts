import type { AdminBanner } from "@/app/[locale]/admin/(content)/banners/types";
import { throwIfFailed } from "@/lib/admin/api-errors";
import type {
  CreateGameBannerInput,
  OffsetGameBannersInput,
  UpdateGameBannerGroupInput,
  UpdateGameBannerInput,
} from "@/lib/admin/game-banner-schemas";

async function sendJson<T>(
  url: string,
  method: "POST" | "PATCH",
  input: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  await throwIfFailed(res);

  return res.json();
}

export function createAdminBanner(
  input: CreateGameBannerInput,
): Promise<AdminBanner> {
  return sendJson("/api/admin/banners", "POST", input);
}

export function updateAdminBanner(
  id: string,
  input: UpdateGameBannerInput,
): Promise<AdminBanner> {
  return sendJson(`/api/admin/banners/${id}`, "PATCH", input);
}

export async function deleteAdminBanner(id: string): Promise<void> {
  const res = await fetch(`/api/admin/banners/${id}`, {
    method: "DELETE",
  });

  await throwIfFailed(res);
}

export function updateAdminBannerGroup(
  input: UpdateGameBannerGroupInput,
): Promise<{
  startDate: string;
  endDate: string;
  updatedCount: number;
}> {
  return sendJson("/api/admin/banners/group", "PATCH", input);
}

export function offsetAdminBanners(input: OffsetGameBannersInput): Promise<{
  updatedCount: number;
  banners: AdminBanner[];
}> {
  return sendJson("/api/admin/banners/offset", "POST", input);
}
