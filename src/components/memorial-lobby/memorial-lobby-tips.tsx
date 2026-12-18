import { useTranslations } from "next-intl";
import { Kbd } from "@/components/ui/kbd";

export function MemorialLobbyTips() {
  const t = useTranslations();

  return (
    <div className="text-muted-foreground text-xs">
      <p>{t("tools.students.detail.memorialLobby.tips.title")}</p>

      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>{t("tools.students.detail.memorialLobby.tips.interactions")}</li>
        <li>{t("tools.students.detail.memorialLobby.tips.voiceLines")}</li>
        <li>{t("tools.students.detail.memorialLobby.tips.scenario")}</li>

        <li>
          {t.rich("tools.students.detail.memorialLobby.tips.screenshot", {
            key: (chunks) => <Kbd>{chunks}</Kbd>,
          })}
        </li>
      </ul>
    </div>
  );
}
