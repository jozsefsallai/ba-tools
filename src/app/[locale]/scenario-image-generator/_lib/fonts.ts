import type { ScenarioFontData } from "@/app/[locale]/scenario-image-generator/_lib/types";

export const SCENARIO_FONT_EN: ScenarioFontData = {
  label: "Noto Sans (EN)",
  family: "Noto Sans",
  files: [
    {
      src: "/assets/fonts/noto-sans/NotoSans-Regular.ttf",
    },
    {
      src: "/assets/fonts/noto-sans/NotoSans-SemiBold.ttf",
      weights: [
        "600",
      ],
    },
    {
      src: "/assets/fonts/noto-sans/NotoSans-Bold.ttf",
      weights: [
        "700",
        "bold",
      ],
    },
  ],
};

export const SCENARIO_FONT_KR: ScenarioFontData = {
  label: "경기천년제목 (KR)",
  family: "GyeonggiTitle",
  files: [
    {
      src: "/assets/fonts/gyeonggi/Gyeonggi-Medium.woff",
    },
  ],
};

export const SCENARIO_FONT_JP: ScenarioFontData = {
  label: "Shin Maru Go (JP)",
  family: "ShinMGoUpr",
  files: [
    {
      src: "/assets/fonts/shinmgoupr/U-OTF-ShinMGoUpr-Medium.otf",
    },
  ],
  nameY: 748,
  affiliationY: 765,
};

export const SCENARIO_FONT_TW: ScenarioFontData = {
  label: "Noto Sans TC (TW)",
  family: "Noto Sans TC",
  files: [
    {
      src: "/assets/fonts/noto-sans-tc/NotoSansTC-Medium.otf",
    },
  ],
};

export const SCENARIO_FONT_TH: ScenarioFontData = {
  label: "RSU (TH)",
  family: "RSU",
  files: [
    {
      src: "/assets/fonts/rsu/RSU-Bold.ttf",
      weights: [
        "normal",
        "bold",
      ],
    },
  ],
};

export const SCENARIO_FONTS: ScenarioFontData[] = [
  SCENARIO_FONT_EN,
  SCENARIO_FONT_KR,
  SCENARIO_FONT_JP,
  SCENARIO_FONT_TW,
  SCENARIO_FONT_TH,
];
