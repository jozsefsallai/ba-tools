"use client";

import { HeartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { DetailSection } from "@/app/[locale]/students/[id]/_components/detail-section";
import bondIcon from "@/assets/images/bond.png";
import { MemorialLobbyLoader } from "@/components/memorial-lobby/memorial-lobby-loader";

type MemorialLobbySectionProps = {
  studentId: string;
  posterUrl: string;
  memorobiLevel: number;
};

export function MemorialLobbySection({
  studentId,
  posterUrl,
  memorobiLevel,
}: MemorialLobbySectionProps) {
  const t = useTranslations();

  return (
    <DetailSection
      title={t("tools.students.detail.sections.memorialLobby")}
      icon={HeartIcon}
    >
      <div className="flex flex-col gap-3">
        {memorobiLevel > 0 && (
          <p className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
            <img src={bondIcon.src} alt="" aria-hidden className="size-4" />

            {t("tools.students.detail.fields.memorobiValue", {
              level: memorobiLevel,
            })}
          </p>
        )}

        <MemorialLobbyLoader studentId={studentId} posterUrl={posterUrl} />
      </div>
    </DetailSection>
  );
}
