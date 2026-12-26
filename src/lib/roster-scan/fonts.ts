import { GAME_FONTS } from "@/lib/game-fonts";
import type { FontFamily } from "@/lib/roster-scan/styles";
import {
  ROSTER_SCAN_LANGUAGES,
  type RosterScanLanguage,
} from "@/lib/roster-scan/types";

const DIGIT_FONTS = [
  ...ROSTER_SCAN_LANGUAGES,
  "en-thin",
] as const;

const loads = new Map<FontFamily, Promise<void>>();

async function downloadFont(family: FontFamily, src: string) {
  const face = new FontFace(family, `url("${src}")`);

  if (!navigator.locks) {
    return face.load();
  }

  return navigator.locks.request(`roster-scan-font:${src}`, () => face.load());
}

function loadFont(family: FontFamily, src: string) {
  const known = loads.get(family);

  if (known) {
    return known;
  }

  const load = downloadFont(family, src).then(
    (face) => {
      // The DOM types only know a window's fonts, but workers have them too
      (self as unknown as Pick<Document, "fonts">).fonts.add(face);
    },
    (error) => {
      loads.delete(family);
      throw error;
    },
  );

  loads.set(family, load);

  return load;
}

// How the subsets were made is in `docs/agents/screenshot-scanning.md`
export async function loadDigitFonts(origin: string) {
  await Promise.all(
    DIGIT_FONTS.map((name) =>
      loadFont(
        `roster-scan-digits-${name}`,
        `${origin}/assets/fonts/digits/${name}.woff2`,
      ),
    ),
  );
}

export function loadNameFont(origin: string, language: RosterScanLanguage) {
  const { files } = GAME_FONTS[language];

  // Names are bold in the languages whose font has more than one weight
  const file = files[files.length - 1];

  return loadFont(`roster-scan-names-${language}`, `${origin}${file.src}`);
}
