export const GAME_FONTS = {
  en: {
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
  },
  kr: {
    family: "GyeonggiTitle",
    files: [
      {
        src: "/assets/fonts/gyeonggi/Gyeonggi-Medium.woff",
      },
    ],
  },
  jp: {
    family: "ShinMGoUpr",
    files: [
      {
        src: "/assets/fonts/shinmgoupr/U-OTF-ShinMGoUpr-Medium.otf",
      },
    ],
  },
  tw: {
    family: "Noto Sans TC",
    files: [
      {
        src: "/assets/fonts/noto-sans-tc/NotoSansTC-Medium.otf",
      },
    ],
  },
  th: {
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
  },
} satisfies Record<string, GameFont>;

export type GameFontFile = {
  src: string;
  weights?: string[];
};

export type GameFont = {
  family: string;
  files: GameFontFile[];
};

const loads = new Map<string, Promise<unknown>>();

// The fonts are too large to load before something needs them.
export function loadGameFont({ family, files }: GameFont) {
  const known = loads.get(family);

  if (known) {
    return known;
  }

  const face = new FontFace(family, `url("${files[0].src}")`);
  document.fonts.add(face);

  const load = face.load().catch((err) => {
    loads.delete(family);
    document.fonts.delete(face);
    throw err;
  });

  loads.set(family, load);

  return load;
}
