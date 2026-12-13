"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { MarkdownTips } from "@/components/common/markdown-tips";
import {
  ShowCreatorField,
  VisibilityField,
} from "@/components/common/visibility-fields";
import { RaidDetailsForm } from "@/components/raid/raid-details-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAutoName } from "@/hooks/use-auto-name";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import type { RaidInfo } from "@/lib/raid-info";
import type { RoadmapRaidItem } from "@/lib/roadmap/types";
import { api } from "~convex/api";
import type { Doc } from "~convex/dataModel";

type GroupVisibility = Doc<"timelineGroup">["visibility"];

export type CreateTimelineGroupProps = {
  roadmapRaids: RoadmapRaidItem[];
};

export function CreateTimelineGroup({
  roadmapRaids,
}: CreateTimelineGroupProps) {
  const t = useTranslations();

  const router = useRouter();

  const createMutation = useMutation(api.timelineGroup.create);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<GroupVisibility>("private");
  const [showCreator, setShowCreator] = useState(false);

  const [raid, setRaid] = useState<RaidInfo | undefined>(undefined);
  const [autoName, setAutoName] = useState(true);

  const { onNameChange } = useAutoName({
    raid,
    autoName,
    setName,
    setAutoName,
  });

  async function handleCreate() {
    const savedShowCreator = visibility === "public" && showCreator;

    try {
      const newGroup = await createMutation({
        name,
        description: description.length > 0 ? description : undefined,
        visibility,
        showCreator: savedShowCreator,
        raid,
        autoName: autoName || undefined,
      });

      track("timeline_group_saved", {
        is_new: true,
        timeline_count: 0,
        visibility,
        show_creator: savedShowCreator,
        raid_type: raid?.type ?? null,
      });

      toast.success(t("tools.myTimelines.createGroup.toasts.success"));

      router.push(`/user/timelines/${newGroup}`);
    } catch (err) {
      console.error("Failed to create timeline group", err);
      toast.error(t("tools.myTimelines.createGroup.toasts.fail"));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">
        {t("tools.myTimelines.createGroup.title")}
      </h2>

      <div className="flex flex-col gap-2">
        <Label htmlFor="name">{t("common.name")}</Label>

        <Input
          id="name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder={t("tools.myTimelines.createGroup.namePlaceholder")}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="description">
          {t("common.description")}

          <small className="text-muted-foreground text-xs">
            {t("common.supportsMarkdown")}
          </small>
        </Label>

        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t(
            "tools.myTimelines.createGroup.descriptionPlaceholder",
          )}
          className="resize-none min-h-24"
        />

        <MarkdownTips />
      </div>

      <VisibilityField value={visibility} onChange={setVisibility} />

      {visibility === "public" && (
        <ShowCreatorField value={showCreator} onChange={setShowCreator} />
      )}

      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="font-semibold">{t("tools.raidDetails.title")}</h3>

            <p className="text-sm text-muted-foreground">
              {t("tools.raidDetails.emptyDescription")}
            </p>
          </div>

          <RaidDetailsForm
            scope="group"
            value={raid}
            onChange={setRaid}
            roadmapRaids={roadmapRaids}
          />
        </CardContent>
      </Card>

      <div>
        <Button onClick={handleCreate} disabled={name.length === 0}>
          {t("tools.myTimelines.createGroup.submit")}
        </Button>
      </div>
    </div>
  );
}
