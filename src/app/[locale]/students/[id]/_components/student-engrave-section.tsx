import { getLocale, getTranslations } from "next-intl/server";
import { DetailSection } from "@/app/[locale]/students/[id]/_components/detail-section";
import { StudentEngravePanel } from "@/app/[locale]/students/[id]/_components/student-engrave-panel";
import { getStudentEngrave } from "@/lib/data/engrave.server";
import { createEngraveNames } from "@/lib/engrave-names";

export async function StudentEngraveSection({
  studentId,
}: {
  studentId: string;
}) {
  const engrave = await getStudentEngrave(studentId);

  if (!engrave) {
    return null;
  }

  const [t, locale] = await Promise.all([
    getTranslations(),
    getLocale(),
  ]);

  const { stageName, stepName, itemName } = createEngraveNames(t, locale);

  const stages = engrave.stages.map((stage) => ({
    stage: stage.stage,
    name: stageName(stage),
    backgroundUrl: stage.backgroundUrl,
  }));

  const steps = engrave.steps.map((step) => ({
    step: step.step,
    stage: step.stage,
    grade: step.grade,
    name: stepName(step),
    iconUrl: step.iconUrl,
    bonuses: step.bonuses,
    credits: step.credits,
    materials: step.materials,
  }));

  const items = engrave.items.map((item) => ({
    itemId: item.itemId,
    iconUrl: item.iconUrl,
    name: itemName(item),
  }));

  // Global's files name the steps once it has them.
  const isJapanOnly = engrave.steps.some(({ name }) => !name);

  return (
    <DetailSection section="engrave">
      <StudentEngravePanel
        stages={stages}
        steps={steps}
        items={items}
        note={
          isJapanOnly && locale !== "ja"
            ? t("tools.students.detail.engrave.jpOnly")
            : undefined
        }
      />
    </DetailSection>
  );
}
