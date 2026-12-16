import type { ScenarioFontData } from "@/app/[locale]/scenario-image-generator/_lib/types";
import { GAME_FONTS } from "@/lib/game-fonts";

export const SCENARIO_FONT_EN: ScenarioFontData = {
  label: "Noto Sans (EN)",
  ...GAME_FONTS.en,
};

export const SCENARIO_FONT_KR: ScenarioFontData = {
  label: "경기천년제목 (KR)",
  ...GAME_FONTS.kr,
};

export const SCENARIO_FONT_JP: ScenarioFontData = {
  label: "Shin Maru Go (JP)",
  ...GAME_FONTS.jp,
  nameY: 748,
  affiliationY: 765,
};

export const SCENARIO_FONT_TW: ScenarioFontData = {
  label: "Noto Sans TC (TW)",
  ...GAME_FONTS.tw,
};

export const SCENARIO_FONT_TH: ScenarioFontData = {
  label: "RSU (TH)",
  ...GAME_FONTS.th,
};

export const SCENARIO_FONTS: ScenarioFontData[] = [
  SCENARIO_FONT_EN,
  SCENARIO_FONT_KR,
  SCENARIO_FONT_JP,
  SCENARIO_FONT_TW,
  SCENARIO_FONT_TH,
];
