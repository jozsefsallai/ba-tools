export type FavorTableEntry = {
  level: number;
  expToNextLevel: number;
  totalExp: number;
};

export type LessonsFavorTableEntry = {
  minRank: number;
  maxRank: number;
  level: number;
  exp: number;
  bonusExp: number;
  bonusChance: number;
};

export const favorTable = [
  {
    level: 1,
    expToNextLevel: 15,
    totalExp: 0,
  },
  {
    level: 2,
    expToNextLevel: 30,
    totalExp: 15,
  },
  {
    level: 3,
    expToNextLevel: 30,
    totalExp: 45,
  },
  {
    level: 4,
    expToNextLevel: 35,
    totalExp: 75,
  },
  {
    level: 5,
    expToNextLevel: 35,
    totalExp: 110,
  },
  {
    level: 6,
    expToNextLevel: 35,
    totalExp: 145,
  },
  {
    level: 7,
    expToNextLevel: 40,
    totalExp: 180,
  },
  {
    level: 8,
    expToNextLevel: 40,
    totalExp: 220,
  },
  {
    level: 9,
    expToNextLevel: 40,
    totalExp: 260,
  },
  {
    level: 10,
    expToNextLevel: 60,
    totalExp: 300,
  },
  {
    level: 11,
    expToNextLevel: 90,
    totalExp: 360,
  },
  {
    level: 12,
    expToNextLevel: 105,
    totalExp: 450,
  },
  {
    level: 13,
    expToNextLevel: 120,
    totalExp: 555,
  },
  {
    level: 14,
    expToNextLevel: 140,
    totalExp: 675,
  },
  {
    level: 15,
    expToNextLevel: 160,
    totalExp: 815,
  },
  {
    level: 16,
    expToNextLevel: 180,
    totalExp: 975,
  },
  {
    level: 17,
    expToNextLevel: 205,
    totalExp: 1155,
  },
  {
    level: 18,
    expToNextLevel: 230,
    totalExp: 1360,
  },
  {
    level: 19,
    expToNextLevel: 255,
    totalExp: 1590,
  },
  {
    level: 20,
    expToNextLevel: 285,
    totalExp: 1845,
  },
  {
    level: 21,
    expToNextLevel: 315,
    totalExp: 2130,
  },
  {
    level: 22,
    expToNextLevel: 345,
    totalExp: 2445,
  },
  {
    level: 23,
    expToNextLevel: 375,
    totalExp: 2790,
  },
  {
    level: 24,
    expToNextLevel: 410,
    totalExp: 3165,
  },
  {
    level: 25,
    expToNextLevel: 445,
    totalExp: 3575,
  },
  {
    level: 26,
    expToNextLevel: 480,
    totalExp: 4020,
  },
  {
    level: 27,
    expToNextLevel: 520,
    totalExp: 4500,
  },
  {
    level: 28,
    expToNextLevel: 560,
    totalExp: 5020,
  },
  {
    level: 29,
    expToNextLevel: 600,
    totalExp: 5580,
  },
  {
    level: 30,
    expToNextLevel: 645,
    totalExp: 6180,
  },
  {
    level: 31,
    expToNextLevel: 690,
    totalExp: 6825,
  },
  {
    level: 32,
    expToNextLevel: 735,
    totalExp: 7515,
  },
  {
    level: 33,
    expToNextLevel: 780,
    totalExp: 8250,
  },
  {
    level: 34,
    expToNextLevel: 830,
    totalExp: 9030,
  },
  {
    level: 35,
    expToNextLevel: 880,
    totalExp: 9860,
  },
  {
    level: 36,
    expToNextLevel: 930,
    totalExp: 10740,
  },
  {
    level: 37,
    expToNextLevel: 985,
    totalExp: 11670,
  },
  {
    level: 38,
    expToNextLevel: 1040,
    totalExp: 12655,
  },
  {
    level: 39,
    expToNextLevel: 1095,
    totalExp: 13695,
  },
  {
    level: 40,
    expToNextLevel: 1155,
    totalExp: 14790,
  },
  {
    level: 41,
    expToNextLevel: 1215,
    totalExp: 15945,
  },
  {
    level: 42,
    expToNextLevel: 1275,
    totalExp: 17160,
  },
  {
    level: 43,
    expToNextLevel: 1335,
    totalExp: 18435,
  },
  {
    level: 44,
    expToNextLevel: 1400,
    totalExp: 19770,
  },
  {
    level: 45,
    expToNextLevel: 1465,
    totalExp: 21170,
  },
  {
    level: 46,
    expToNextLevel: 1530,
    totalExp: 22635,
  },
  {
    level: 47,
    expToNextLevel: 1600,
    totalExp: 24165,
  },
  {
    level: 48,
    expToNextLevel: 1670,
    totalExp: 25765,
  },
  {
    level: 49,
    expToNextLevel: 1740,
    totalExp: 27435,
  },
  {
    level: 50,
    expToNextLevel: 1815,
    totalExp: 29175,
  },
  {
    level: 51,
    expToNextLevel: 1890,
    totalExp: 30990,
  },
  {
    level: 52,
    expToNextLevel: 1965,
    totalExp: 32880,
  },
  {
    level: 53,
    expToNextLevel: 2040,
    totalExp: 34845,
  },
  {
    level: 54,
    expToNextLevel: 2120,
    totalExp: 36885,
  },
  {
    level: 55,
    expToNextLevel: 2200,
    totalExp: 39005,
  },
  {
    level: 56,
    expToNextLevel: 2280,
    totalExp: 41205,
  },
  {
    level: 57,
    expToNextLevel: 2365,
    totalExp: 43485,
  },
  {
    level: 58,
    expToNextLevel: 2450,
    totalExp: 45850,
  },
  {
    level: 59,
    expToNextLevel: 2535,
    totalExp: 48300,
  },
  {
    level: 60,
    expToNextLevel: 2625,
    totalExp: 50835,
  },
  {
    level: 61,
    expToNextLevel: 2715,
    totalExp: 53460,
  },
  {
    level: 62,
    expToNextLevel: 2805,
    totalExp: 56175,
  },
  {
    level: 63,
    expToNextLevel: 2895,
    totalExp: 58980,
  },
  {
    level: 64,
    expToNextLevel: 2990,
    totalExp: 61875,
  },
  {
    level: 65,
    expToNextLevel: 3085,
    totalExp: 64865,
  },
  {
    level: 66,
    expToNextLevel: 3180,
    totalExp: 67950,
  },
  {
    level: 67,
    expToNextLevel: 3280,
    totalExp: 71130,
  },
  {
    level: 68,
    expToNextLevel: 3380,
    totalExp: 74410,
  },
  {
    level: 69,
    expToNextLevel: 3480,
    totalExp: 77790,
  },
  {
    level: 70,
    expToNextLevel: 3585,
    totalExp: 81270,
  },
  {
    level: 71,
    expToNextLevel: 3690,
    totalExp: 84855,
  },
  {
    level: 72,
    expToNextLevel: 3795,
    totalExp: 88545,
  },
  {
    level: 73,
    expToNextLevel: 3900,
    totalExp: 92340,
  },
  {
    level: 74,
    expToNextLevel: 4010,
    totalExp: 96240,
  },
  {
    level: 75,
    expToNextLevel: 4120,
    totalExp: 100250,
  },
  {
    level: 76,
    expToNextLevel: 4230,
    totalExp: 104370,
  },
  {
    level: 77,
    expToNextLevel: 4345,
    totalExp: 108600,
  },
  {
    level: 78,
    expToNextLevel: 4460,
    totalExp: 112945,
  },
  {
    level: 79,
    expToNextLevel: 4575,
    totalExp: 117405,
  },
  {
    level: 80,
    expToNextLevel: 4695,
    totalExp: 121980,
  },
  {
    level: 81,
    expToNextLevel: 4815,
    totalExp: 126675,
  },
  {
    level: 82,
    expToNextLevel: 4935,
    totalExp: 131490,
  },
  {
    level: 83,
    expToNextLevel: 5055,
    totalExp: 136425,
  },
  {
    level: 84,
    expToNextLevel: 5180,
    totalExp: 141480,
  },
  {
    level: 85,
    expToNextLevel: 5305,
    totalExp: 146660,
  },
  {
    level: 86,
    expToNextLevel: 5430,
    totalExp: 151965,
  },
  {
    level: 87,
    expToNextLevel: 5560,
    totalExp: 157395,
  },
  {
    level: 88,
    expToNextLevel: 5690,
    totalExp: 162955,
  },
  {
    level: 89,
    expToNextLevel: 5820,
    totalExp: 168645,
  },
  {
    level: 90,
    expToNextLevel: 5955,
    totalExp: 174465,
  },
  {
    level: 91,
    expToNextLevel: 6090,
    totalExp: 180420,
  },
  {
    level: 92,
    expToNextLevel: 6225,
    totalExp: 186510,
  },
  {
    level: 93,
    expToNextLevel: 6360,
    totalExp: 192735,
  },
  {
    level: 94,
    expToNextLevel: 6500,
    totalExp: 199095,
  },
  {
    level: 95,
    expToNextLevel: 6640,
    totalExp: 205595,
  },
  {
    level: 96,
    expToNextLevel: 6780,
    totalExp: 212235,
  },
  {
    level: 97,
    expToNextLevel: 6925,
    totalExp: 219015,
  },
  {
    level: 98,
    expToNextLevel: 7070,
    totalExp: 225940,
  },
  {
    level: 99,
    expToNextLevel: 7215,
    totalExp: 233010,
  },
  {
    level: 100,
    expToNextLevel: 7365,
    totalExp: 240225,
  },
  {
    level: 101,
    expToNextLevel: 0,
    totalExp: 0,
  },
] as const satisfies FavorTableEntry[];

export const favorTableMap: Record<number, FavorTableEntry> = favorTable.reduce(
  (acc, entry) => {
    acc[entry.level] = entry;

    return acc;
  },
  {} as Record<number, FavorTableEntry>,
);

export function getBondLevelFromTotalExp(exp: number): number {
  let nextLevel: FavorTableEntry = favorTable[0];

  for (const entry of favorTable) {
    nextLevel = entry;

    if (entry.totalExp > exp) {
      break;
    }
  }

  if (nextLevel.level === 101) {
    return favorTable[99].level;
  }

  return (
    favorTable.find((entry) => entry.level === nextLevel.level - 1) ??
    favorTable[0]
  ).level;
}

export const lessonsFavorTable: LessonsFavorTableEntry[] = [
  {
    minRank: 1,
    maxRank: 3,
    level: 1,
    exp: 15,
    bonusExp: 15,
    bonusChance: 0.1,
  },
  {
    minRank: 4,
    maxRank: 6,
    level: 2,
    exp: 15,
    bonusExp: 15,
    bonusChance: 0.15,
  },
  {
    minRank: 7,
    maxRank: 9,
    level: 3,
    exp: 15,
    bonusExp: 15,
    bonusChance: 0.2,
  },
  {
    minRank: 10,
    maxRank: 10,
    level: 4,
    exp: 15,
    bonusExp: 15,
    bonusChance: 0.25,
  },
  {
    minRank: 11,
    maxRank: 11,
    level: 5,
    exp: 20,
    bonusExp: 20,
    bonusChance: 0.25,
  },
  {
    minRank: 12,
    maxRank: 12,
    level: 6,
    exp: 25,
    bonusExp: 25,
    bonusChance: 0.25,
  },
];
