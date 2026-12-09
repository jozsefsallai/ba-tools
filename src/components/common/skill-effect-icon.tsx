"use client";

import { FallbackImage } from "@/components/common/fallback-image";
import { cn } from "@/lib/utils";

export function SkillEffectIcon({
  iconUrl,
  className,
}: {
  iconUrl: string | null | undefined;
  className?: string;
}) {
  if (!iconUrl) {
    return null;
  }

  return (
    <FallbackImage
      src={iconUrl}
      alt=""
      aria-hidden
      loading="lazy"
      className={cn("inline-block shrink-0 object-contain", className)}
    />
  );
}
