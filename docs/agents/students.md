# Students, skills and sprites

Read this before working on the Students page filters, skill data, skill card variants or the student page's sprite gallery. Where the data comes from is in [game-data.md](game-data.md).

## Skill effect filter

The Students page filters by skill effect: the effects the game's own skill filter offers (`SkillEffect.filterable`, plus `EXTRA_FILTER_EFFECTS`) and damage.

- Students must meet every condition, and a condition is met by any of its alternatives: an effect, or a whole category through its "Any" button.
- Each alternative names the skill slots (Basic+ is the bond gear T2 skill, Enhanced+ the Exclusive Weapon ★2 one) and targets (self, single, area, Special or Striker students) it applies to.
- A condition's "or" button sends the next picks into it as alternatives.

**URL format:** `effects=` holds the conditions as 3-character codes, a bit set of whole categories, slots and targets followed by the effects (`src/lib/skills/skill-effect-link.ts`), to keep links short enough for chat apps. Reordering or adding to the categories, slots or targets breaks shared links.

**Readable format:** `effect~effect.slots.targets|...,...` (`-` between slots or targets; a category name stands for all its effects). The page still reads it from `fx=` for older links, and the API and MCP take it as `skillEffects` on `GET /api/v1/students` / `search_students`, rejecting what the page would drop (`findSkillEffectConditionProblems`), and list the effect ids at `GET /api/v1/skill-effects` / `list_skill_effects`.

**Storage:** each student's use of an effect is one number, a 6-bit target set per slot packed with arithmetic (`packSlotTargets`), because 36 bits don't fit JS bitwise operators (`getSkillEffectFilterOptions`, `src/lib/data/student-skill-effects.server.ts`).

**Targets and damage** aren't in the game data: `src/lib/skills/skill-targets.ts` reads them from the Japanese descriptions, where the target phrase comes before the effect. Effects it can't place only match with no target picked.

**Names:** effects with no name in the page's language get one from `tools.students.skillEffects.fallbackNames` (by icon name), else Japanese.

## EX skill level 6

The last step of Mindscape Bloom (Engrave in the code, see [game-data.md](game-data.md)) raises a few students' EX skill to level 6, so their `StudentSkill.maxLevel` is 6. Anything that shows a skill at its highest level should use `regularMaxLevel` (`src/lib/skills/skill-levels.ts`), because almost nobody has level 6; the student page and Plana show it separately and say what it takes.

Global's files already have a text for level 6, but it's a leftover that says something else, so the sync drops it until its Japanese text matches JP's. `getStudentSkills` fills such levels from the other language and lists them in `fallbackLevels`.

## Skill card variants

EX skills that show other art than the student's default skill card (stances, Hina (Dress)'s shots, Ibuki riding Iroha's tank) have `StudentSkill.cardTexture`, set by the skill sync; the image sync publishes the art at `v2/images/skill-portraits/variants/`. The Timeline Visualizer offers them as card variants (`getSkillCardVariants`, passed down by `StudentsProvider`), and timeline items store the texture name as `variantId`. Ids from when the variants were listed by hand (`shot_1`, `angry`, ...) are mapped in `src/lib/skill-card.ts`. A new variant needs both syncs to run.

## Sprite gallery

The student page's carousel shows the student's sprites, then its family's other students (one group each), then its non-playable variants (story-only outfits, `v2/images/students/spine/_other/<id>/`), following the `related` links in the sprite manifest (`StudentSpriteManifest`).

- The image sync renders the variants and rewrites the links of every student whenever it runs with sprites (`pnpm game-data images`; `--all-variants` renders every family's unpublished variants, `--refresh-variants` published ones again).
- Families come from `baseVariantId`; variants are found by portrait or Japanese name.
- `src/lib/game-data/sprite-variants.ts` fixes wrong links, leaves skeletons out (`family: null`) and marks spoilers, which stay blurred until revealed.
- Variants aren't named.
