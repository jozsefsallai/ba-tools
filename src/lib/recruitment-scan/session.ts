import { HARD_PITY, type RecruitmentKind } from "@/lib/recruitment";
import type { ScannedCard } from "@/lib/recruitment-scan/types";

// How far apart the portraits of two screenshots of the same recruitment are,
// per color channel. Shines pass over the cards, so they're never the same
const SAME_PORTRAIT = 16;

/** A pick-up student on a screenshot. */
export type ScreenshotPickup = {
  studentId: string;
  /** How many students were recruited after this one in the same recruitment */
  pullsAfter?: number;
};

/** What one screenshot adds to a session, after the user's corrections. */
export type SessionScreenshot = {
  kind: RecruitmentKind | null;
  /** The Recruitment Mileage, which counts the pulls of the banner cycle */
  mileage: number | null;
  /** The banner type's charge after the recruitment */
  charge: number | null;
  /** The students recruited */
  pulls: number;
  threeStars: number;
  pickups: ScreenshotPickup[];
};

export type ImportedPickup = {
  studentId: string;
  kind: RecruitmentKind;
  /** The banner type's pulls in the session, up to the pick-up's recruitment */
  totalPulls?: number;
  /** The charge after the pick-up, which the rest of its recruitment built up */
  chargeAfter?: number;
  /**
   * The charge the pick-up came at, when the screenshots show it: the charge of
   * the recruitment before plus the students up to the pick-up, or the students
   * since the recruitment's pick-up before it. Unlike what the pulls work out
   * to, this holds when the screenshots leave out part of the session.
   */
  charge?: number;
};

export type ImportedSession = {
  /** Pulls up to the last screenshot. Null for a banner type without screenshots */
  pulls: Record<RecruitmentKind, number | null>;
  threeStars: number;
  pickups: ImportedPickup[];
};

type RecruitmentCards = Pick<SessionScreenshot, "mileage"> & {
  cards: ScannedCard[];
};

type ShownCharge = {
  charge: number;
  mileage: number;
};

/**
 * Whether two screenshots show the same recruitment. Ten students coming in
 * the same order twice doesn't happen, so the cards alone decide it.
 */
export function isSameRecruitment(a: ScannedCard[], b: ScannedCard[]) {
  if (a.length !== b.length) {
    return false;
  }

  return a.every((card, index) => {
    const other = b[index];

    if (
      card.stars !== other.stars ||
      card.signature.length !== other.signature.length
    ) {
      return false;
    }

    let difference = 0;

    for (let i = 0; i < card.signature.length; i++) {
      difference += Math.abs(card.signature[i] - other.signature[i]);
    }

    return difference / card.signature.length <= SAME_PORTRAIT;
  });
}

/** How much a screenshot tells: its pick-ups first, then the students known. */
function detail(cards: ScannedCard[]) {
  return (
    cards.filter((card) => card.pickup).length * cards.length +
    cards.filter((card) => card.studentId !== null).length
  );
}

/**
 * For each screenshot, the other one to use in its place when both show the
 * same recruitment: the same cards, or as many at the same mileage. The cards
 * of students recruited before show the student, their Elephs and their Eligma
 * by turns, so two screenshots of one recruitment can look nothing alike, and
 * the one that tells the most is kept: Eligma is the same for any 3★ student.
 */
export function findDuplicates(screenshots: RecruitmentCards[]) {
  // The first screenshot of each one's recruitment
  const first = screenshots.map(({ cards, mileage }, index) => {
    const original = screenshots.findIndex(
      (earlier, earlierIndex) =>
        earlierIndex < index &&
        (isSameRecruitment(earlier.cards, cards) ||
          (mileage !== null &&
            earlier.mileage === mileage &&
            earlier.cards.length === cards.length)),
    );

    return original < 0 ? index : original;
  });

  // An earlier one can itself repeat another
  const recruitment = first.map((original) => first[original]);

  return screenshots.map((_, index) => {
    let kept = recruitment[index];

    for (let other = 0; other < screenshots.length; other++) {
      if (
        recruitment[other] === recruitment[index] &&
        detail(screenshots[other].cards) > detail(screenshots[kept].cards)
      ) {
        kept = other;
      }
    }

    return kept === index ? null : kept;
  });
}

/**
 * Works out a session from screenshots of some of its recruitments.
 *
 * A session covers a banner cycle, and so does the mileage, which makes it the
 * session's pull count at each screenshot. Recruitments nobody took a
 * screenshot of show up as jumps in the mileage, and count for the banner type
 * of the screenshot after them: the mileage doesn't say which they were on.
 */
export function importSession(
  screenshots: SessionScreenshot[],
): ImportedSession {
  const ordered = screenshots.every(({ mileage }) => mileage !== null)
    ? [
        ...screenshots,
      ].sort((a, b) => (a.mileage as number) - (b.mileage as number))
    : screenshots;

  const kinds = ordered.flatMap(({ kind }) =>
    kind
      ? [
          kind,
        ]
      : [],
  );

  // A screenshot whose charge bar wasn't found is of the type most others are
  const usualKind: RecruitmentKind =
    kinds.filter((kind) => kind === "limited").length > kinds.length / 2
      ? "limited"
      : "permanent";

  const session: ImportedSession = {
    pulls: {
      permanent: null,
      limited: null,
    },
    threeStars: 0,
    pickups: [],
  };

  let mileage = 0;
  let mileageKnown = true;

  // The charge each banner type's last screenshot shows, and the mileage there
  const shown: Partial<Record<RecruitmentKind, ShownCharge>> = {};

  // Until a screenshot's mileage can't be read, the pulls before it are known
  const known: Record<RecruitmentKind, boolean> = {
    permanent: true,
    limited: true,
  };

  for (const screenshot of ordered) {
    const kind = screenshot.kind ?? usualKind;

    const added =
      screenshot.mileage === null
        ? screenshot.pulls
        : Math.max(screenshot.pulls, screenshot.mileage - mileage);

    mileage = screenshot.mileage ?? mileage + screenshot.pulls;

    if (screenshot.mileage === null) {
      mileageKnown = false;
      known.permanent = false;
      known.limited = false;
    }

    const pulls = (session.pulls[kind] ?? 0) + added;

    session.pulls[kind] = pulls;
    session.threeStars += screenshot.threeStars;

    // The charge before this recruitment, when the screenshot before is of the
    // recruitment right before it
    const before = shown[kind];

    let charge =
      before &&
      mileageKnown &&
      screenshot.mileage !== null &&
      screenshot.mileage - before.mileage === screenshot.pulls
        ? before.charge
        : null;

    let counted = 0;

    for (const [index, pickup] of screenshot.pickups.entries()) {
      const last = index === screenshot.pickups.length - 1;

      // How many students into the recruitment the pick-up is
      const position =
        pickup.pullsAfter === undefined
          ? null
          : screenshot.pulls - pickup.pullsAfter;

      const direct =
        charge === null || position === null
          ? null
          : charge + position - counted;

      session.pickups.push({
        studentId: pickup.studentId,
        kind,
        totalPulls: known[kind] ? pulls : undefined,
        // The bar shows the charge after the last pick-up. An earlier one's
        // is the students between it and the end of the recruitment
        chargeAfter: last
          ? (screenshot.charge ?? pickup.pullsAfter)
          : pickup.pullsAfter,
        charge:
          direct !== null && direct >= 1 && direct <= HARD_PITY
            ? direct
            : undefined,
      });

      // A pick-up empties the charge
      charge = position === null ? null : 0;
      counted = position ?? 0;
    }

    if (screenshot.charge === null) {
      delete shown[kind];
    } else {
      shown[kind] = {
        charge: screenshot.charge,
        mileage,
      };
    }
  }

  return session;
}
