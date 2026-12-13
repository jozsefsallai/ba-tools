import type { PvpPixelImage, PvpStudentField } from "@/lib/pvp";
import descriptor from "@/lib/pvp/anonymous-icon.json";
import {
  matchPvpIcon,
  PVP_ICON_CATALOG_FORMAT,
  type PvpIconCatalog,
} from "@/lib/pvp/icon-match";

// 12x12 RGBA samples from the question-mark representative in the supplied
// anonymous report. This is a UI template, independent of student artwork.
const ANONYMOUS_TEMPLATES = Uint8Array.from(descriptor);

// Require a close UI-template match, rather than the more permissive student
// threshold. Pale student portraits and blank blue/white crops must not pass.
const ANONYMOUS_MAX_DISTANCE = 18;

const ANONYMOUS_CATALOG: PvpIconCatalog = {
  format: PVP_ICON_CATALOG_FORMAT,
  asset: "anonymous",
  students: [
    {
      id: "anonymous",
      name: "Anonymous",
    },
  ],
};

export function recognizePvpAnonymousOpponent(
  image: PvpPixelImage,
): PvpStudentField | null {
  const match = matchPvpIcon(
    {
      ...image,
      iconCard: undefined,
    },
    ANONYMOUS_CATALOG,
    ANONYMOUS_TEMPLATES,
  );

  const distance = match.candidates[0]?.distance;

  if (distance == null || distance > ANONYMOUS_MAX_DISTANCE) {
    return null;
  }

  return {
    value: null,
    rawText: "Anonymous icon",
    confidence: match.confidence,
    uncertain: false,
    crop: image,
    iconMatch: {
      studentId: null,
      candidates: [],
      confidence: match.confidence,
      margin: 0,
      uncertain: false,
    },
  };
}
