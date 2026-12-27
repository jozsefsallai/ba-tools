import z from "zod";
import {
  BannerChargeCategory,
  BannerCounterKind,
  BannerKind,
} from "../lib/db/client";

export type RawGameBanner = z.infer<typeof rawGameBanner>;

export type AddGameBannersPayload = z.infer<typeof addGameBannersPayload>;

export type OffsetGameBannersPayload = z.infer<typeof offsetGameBannersPayload>;

export type RawBanner = z.infer<typeof rawBanner>;

export type SetBannersPayload = z.infer<typeof setBannersPayload>;

export type SyncAronaBotBannersPayload = z.input<
  typeof syncAronaBotBannersPayload
>;

export type UpdateAronaBotBannersPayload = z.infer<
  typeof updateAronaBotBannersPayload
>;

export type ListNewStudentsPayload = z.input<typeof listNewStudentsPayload>;

export type SyncImageAssetsPayload = z.input<typeof syncImageAssetsPayload>;

export type SyncStudentSkillsPayload = z.input<typeof syncStudentSkillsPayload>;

export type SyncBondStoriesPayload = z.input<typeof syncBondStoriesPayload>;

export type SyncEngravePayload = z.input<typeof syncEngravePayload>;

export type SyncMissionsPayload = z.input<typeof syncMissionsPayload>;

export type SyncGameItemsPayload = z.input<typeof syncGameItemsPayload>;

export type SyncFurniturePayload = z.input<typeof syncFurniturePayload>;

export type SyncUpcomingContentPayload = z.input<
  typeof syncUpcomingContentPayload
>;

export type SyncStoriesPayload = z.input<typeof syncStoriesPayload>;

export type SeedStudentsPayload = z.input<typeof seedStudentsPayload>;

export type SeedGiftsPayload = z.input<typeof seedGiftsPayload>;

// [year, month, day]
const calendarDate = z.tuple([
  z.number().int(),
  z.number().int(),
  z.number().int(),
]);

export const rawGameBanner = z.object({
  start: calendarDate,
  end: calendarDate,
  students: z.array(z.string()),
  freePulls: z.number().int().optional(),
  name: z.string().optional(),
  isSelectablePickup: z.boolean().optional(),
});

export const addGameBannersPayload = z.object({
  banners: z.array(rawGameBanner),
});

export const offsetGameBannersPayload = z.object({
  currentStart: calendarDate,
  offsetDays: z.number().int(),
});

export const rawBanner = z.object({
  id: z.string(),
  name: z.string(),
  isPickup: z.boolean(),
  isFest: z.boolean(),
  kind: z.enum(BannerKind),
  counterKind: z.enum(BannerCounterKind),
  chargeCategory: z.enum(BannerChargeCategory).optional(),
  pickupStudents: z.array(z.string()).optional(),
  extraStudents: z.array(z.string()).optional(),
  additionalThreeStarStudents: z.array(z.string()).optional(),
});

export const setBannersPayload = z.object({
  banners: z.array(rawBanner),
});

export const syncAronaBotBannersPayload = z.object({
  source: z
    .enum([
      "schedule",
      "banners-changed",
      "manual",
    ])
    .default("manual"),
});

export const updateAronaBotBannersPayload = z.object({
  kinds: z.array(z.enum(BannerKind)).min(1),
  banners: z.array(rawBanner),
  // ISO timestamp of the sync, so a retried run uses the same date
  date: z.iso.datetime(),
});

const sqlcipherKey = z
  .string()
  .regex(/^[0-9a-fA-F]{64}$/, "Expected 64 hex characters")
  .optional();

export const listNewStudentsPayload = z.object({
  sqlcipherKey,
});

export const syncImageAssetsPayload = z.object({
  sqlcipherKey,
  devNames: z.array(z.string().min(1)).min(1),
  dryRun: z.boolean().default(false),
  overwrite: z.boolean().default(true),
  spineSprites: z.boolean().default(true),
  memorialLobbies: z.boolean().default(true),
  refreshSpriteVariants: z.boolean().default(false),
});

export const syncStudentSkillsPayload = z.object({
  sqlcipherKey,
  globalSqlcipherKey: sqlcipherKey,
  // All students when omitted
  devNames: z.array(z.string().min(1)).optional(),
  dryRun: z.boolean().default(false),
});

export const syncBondStoriesPayload = z.object({
  sqlcipherKey,
  globalSqlcipherKey: sqlcipherKey,
  // All students when omitted
  devNames: z.array(z.string().min(1)).optional(),
  dryRun: z.boolean().default(false),
});

export const syncEngravePayload = z.object({
  sqlcipherKey,
  globalSqlcipherKey: sqlcipherKey,
  // All students when omitted
  devNames: z.array(z.string().min(1)).optional(),
  dryRun: z.boolean().default(false),
});

export const syncMissionsPayload = z.object({
  sqlcipherKey,
  globalSqlcipherKey: sqlcipherKey,
  dryRun: z.boolean().default(false),
});

export const syncGameItemsPayload = z.object({
  sqlcipherKey,
  globalSqlcipherKey: sqlcipherKey,
  dryRun: z.boolean().default(false),
});

export const syncFurniturePayload = z.object({
  sqlcipherKey,
  globalSqlcipherKey: sqlcipherKey,
  dryRun: z.boolean().default(false),
});

export const syncUpcomingContentPayload = z.object({
  sqlcipherKey,
  globalSqlcipherKey: sqlcipherKey,
  // What started the run. Scheduled runs and their retries wait for JP
  // maintenance to end; a manual run syncs right away.
  source: z
    .enum([
      "schedule",
      "retry",
      "manual",
    ])
    .default("manual"),
  // How many maintenance checks came before this one
  retry: z.number().int().min(0).default(0),
});

export const syncStoriesPayload = z.object({
  globalSqlcipherKey: sqlcipherKey,
  // All types when omitted
  storyTypes: z
    .array(
      z.enum([
        "main",
        "group",
        "mini",
        "event",
        "bond",
      ]),
    )
    .optional(),
  dryRun: z.boolean().default(false),
});

function perServerTuple<T extends z.ZodType>(item: T) {
  return z.tuple([
    item,
    item,
    item,
  ]);
}

const nameOverride = z.object({
  name: z.string(),
  firstName: z.string(),
  lastName: z.string(),
});

export const seedStudentInput = z.looseObject({
  Id: z.number().int(),
  PathName: z.string().min(1),
  DevName: z.string().min(1),
  Name: z.string().min(1),
  IsReleased: perServerTuple(z.boolean()),
  IsLimited: perServerTuple(z.number().int()),
  SearchTags: z.array(z.string()),
  baseVariantId: z.string().min(1).nullable().optional(),
  __nameOverrides: z
    .object({
      en: nameOverride.optional(),
      jp: nameOverride.optional(),
      kr: nameOverride.optional(),
      tw: nameOverride.optional(),
      th: nameOverride.optional(),
    })
    .optional(),
});

export const seedStudentsPayload = z.object({
  students: z.array(seedStudentInput).optional(),
});

export const seedGiftsStudentInput = z.looseObject({
  PathName: z.string().min(1),
  FavorItemTags: z.array(z.string()),
  FavorItemUniqueTags: z.array(z.string()),
});

export const seedGiftsPayload = z.object({
  students: z.array(seedGiftsStudentInput).optional(),
  sqlcipherKey,
});
