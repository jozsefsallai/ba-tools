import type { Translate } from "@/i18n/types";
import type { StudentEngraveView } from "@/lib/data/engrave.server";

// `Item_Icon_Engrave_Diary_2`
const MATERIAL_ICON_RE =
  /_Engrave_(Stickynote|Diary|Notepaper|Letter)_([1-4])$/;

type Stage = Pick<
  StudentEngraveView["stages"][number],
  "stage" | "name" | "nameJP"
>;

type Step = Pick<
  StudentEngraveView["steps"][number],
  "step" | "name" | "nameJP"
>;

type Item = StudentEngraveView["items"][number];

type MaterialKind = "Stickynote" | "Diary" | "Notepaper" | "Letter";

type MaterialColor = "1" | "2" | "3" | "4";

function translateMaterial(t: Translate, iconName: string) {
  const match = MATERIAL_ICON_RE.exec(iconName);

  if (!match) {
    return null;
  }

  const kind = match[1] as MaterialKind;
  const color = match[2] as MaterialColor;

  return t(`tools.students.detail.engrave.materialNames.${kind}`, {
    color: t(`tools.students.detail.engrave.materialColors.${color}`),
  });
}

/**
 * Names the stages, steps and materials of Engrave in the reader's language. Until
 * Global names them, English comes from our own translations.
 */
export function createEngraveNames(t: Translate, locale: string) {
  const isJapanese = locale === "ja";

  function stageName({ stage, name, nameJP }: Stage) {
    return (isJapanese ? nameJP : name) ?? t(`common.engraveStage.${stage}`);
  }

  function stepName({ step, name, nameJP }: Step) {
    return (
      (isJapanese ? nameJP : name) ??
      t(
        `tools.students.detail.engrave.steps.${step}` as Parameters<
          typeof t
        >[0],
      )
    );
  }

  function itemName({ name, nameJP, iconName }: Item) {
    const ownName = isJapanese ? nameJP : name;

    return (
      ownName ?? translateMaterial(t, iconName) ?? name ?? nameJP ?? iconName
    );
  }

  return {
    stageName,
    stepName,
    itemName,
  };
}
