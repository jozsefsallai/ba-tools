import type { TextStyle } from "@/lib/roster-scan/text";
import type { RosterScanLanguage } from "@/lib/roster-scan/types";

// On a 2000x1250 screenshot, fitted to screenshots of the game in every language
const FITTED_STYLES: Record<
  RosterScanLanguage,
  Record<keyof LanguageStyles, FittedStyle>
> = {
  en: {
    level: {
      size: 26,
      spacing: -2.5,
      lean: 0.24,
    },
    bond: {
      size: 25,
      spacing: -2,
    },
    skill: {
      size: 24.5,
      spacing: -0.5,
      bold: 0.5,
    },
    tier: {
      size: 23.5,
      spacing: -1,
      lean: 0.24,
      bold: 1,
    },
    talent: {
      size: 21.5,
      spacing: -0.5,
      bold: 1,
    },
    name: {
      size: 40.05,
    },
  },
  kr: {
    level: {
      size: 26.5,
      spacing: -2,
      lean: 0.28,
    },
    bond: {
      size: 25,
      spacing: -1,
      bold: 0.5,
    },
    skill: {
      size: 26,
      bold: 1,
    },
    tier: {
      size: 25,
      spacing: -1,
      lean: 0.24,
      bold: 1,
    },
    talent: {
      size: 22,
      bold: 1.5,
    },
    name: {
      size: 40,
      bold: 0.5,
    },
  },
  tw: {
    level: {
      size: 27,
      spacing: -2,
      lean: 0.24,
    },
    bond: {
      size: 25,
      spacing: -1,
    },
    skill: {
      size: 25.5,
      bold: 1,
    },
    tier: {
      size: 24,
      spacing: -1,
      lean: 0.24,
      bold: 1.5,
    },
    talent: {
      size: 21.5,
      bold: 1.5,
    },
    name: {
      size: 40,
      bold: 0.5,
    },
  },
  th: {
    level: {
      size: 26.5,
      spacing: -1.5,
      lean: 0.16,
    },
    bond: {
      size: 26,
      spacing: -1,
    },
    skill: {
      size: 26.5,
    },
    tier: {
      size: 25.5,
      spacing: -1,
      lean: 0.24,
      bold: 0.5,
    },
    talent: {
      size: 22.5,
      bold: 0.5,
    },
    name: {
      size: 42.25,
    },
  },
  jp: {
    level: {
      size: 25,
      spacing: -1.5,
      lean: 0.2,
    },
    bond: {
      size: 23.5,
      spacing: -1,
    },
    skill: {
      size: 24.5,
      bold: 0.5,
    },
    tier: {
      size: 22.5,
      spacing: -0.5,
      lean: 0.28,
      bold: 1,
    },
    talent: {
      size: 19.5,
      bold: 1.5,
    },
    name: {
      size: 40.5,
      bold: 0.5,
    },
  },
};

// On some PCs, the game in English draws slanted text in a lighter weight
const THIN_ENGLISH_STYLES: Partial<Record<keyof LanguageStyles, FittedStyle>> =
  {
    level: {
      size: 25.5,
      spacing: -3,
      lean: 0.18,
    },
    tier: {
      size: 23.5,
      spacing: -1,
      lean: 0.22,
    },
  };

export type FontFamily =
  | `roster-scan-${"digits" | "names"}-${RosterScanLanguage}`
  | "roster-scan-digits-en-thin";

export type LanguageStyles = Record<
  "level" | "bond" | "skill" | "tier" | "talent" | "name",
  TextStyle
>;

type FittedStyle = Omit<TextStyle, "font">;

export function thinStyleOf(
  language: RosterScanLanguage,
  field: keyof LanguageStyles,
): TextStyle | null {
  const style = language === "en" ? THIN_ENGLISH_STYLES[field] : undefined;

  return style
    ? {
        ...style,
        font: "roster-scan-digits-en-thin" satisfies FontFamily,
      }
    : null;
}

export function styleOf(
  language: RosterScanLanguage,
  field: keyof LanguageStyles,
): TextStyle {
  const kind = field === "name" ? "names" : "digits";

  return {
    ...FITTED_STYLES[language][field],
    font: `roster-scan-${kind}-${language}` satisfies FontFamily,
  };
}
