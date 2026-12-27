import type { McpServer } from "@modelcontextprotocol/server";
import { defineTool, idInput } from "@/lib/mcp/define-tool";
import { describeEnumInput, type EnumSection } from "@/lib/mcp/enrich.server";
import {
  bondRanksSchema,
  getGift,
  getRoadmap,
  getStudent,
  getStudentEngrave,
  getStudentSkills,
  giftSearchSchema,
  listBanners,
  listBondRanks,
  listGifts,
  listSkillEffects,
  listStudents,
  roadmapSchema,
  skillEffectListSchema,
  studentSearchSchema,
  studentSkillsSchema,
} from "@/lib/public-api/resources/game-data.server";
import {
  getMissionDetail,
  listMissionSummaries,
  missionSearchSchema,
} from "@/lib/public-api/resources/missions.server";

const studentIdentifier = idInput(
  "Student id (e.g. `shiroko_swimsuit`). When you only have a name, find the id with `search_students`.",
);

const enumFilters = [
  "school",
  "club",
  "attackType",
  "defenseType",
  "combatClass",
  "combatRole",
  "weaponType",
] as const satisfies (keyof typeof studentSearchSchema.shape & EnumSection)[];

const studentSearchInput = {
  ...studentSearchSchema.shape,
  ...Object.fromEntries(
    enumFilters.map((key) => [
      key,
      studentSearchSchema.shape[key].describe(describeEnumInput(key)),
    ]),
  ),
} as typeof studentSearchSchema.shape;

export function registerGameDataTools(server: McpServer) {
  defineTool(
    server,
    "search_students",
    {
      title: "Search students",
      description:
        "Search Blue Archive students by fuzzy name (`q`), combat filters, and what their skills do (`skillEffects`: buffs, debuffs, crowd control, healing and damage, by skill and target; get effect ids from `list_skill_effects`). With `q`, results are best match first and include `matchScore`. Each student has `iconUrl` and `portraitUrl`. Enum fields are internal names; use the `...Label` field beside each (e.g. `defenseType: Unarmed`, `defenseTypeLabel: Special`) when talking to the user.",
      kind: "read",
      input: studentSearchInput,
    },
    (input) => listStudents(input),
  );

  defineTool(
    server,
    "list_skill_effects",
    {
      title: "List skill effects",
      description:
        "The skill effects students can be searched by with `search_students`' `skillEffects`: buffs, debuffs, crowd control, healing, and `Damage` for damage dealing. Each has its `id`, `category`, `name` and how many students have it (`studentCount`).",
      kind: "read",
      input: skillEffectListSchema.shape,
    },
    (input) => listSkillEffects(input),
  );

  defineTool(
    server,
    "get_student",
    {
      title: "Get student",
      description:
        "One student's full profile: stats, terrain adaptation (`...Grade`: D to SS; street = Urban, outdoor = Field, indoor = Indoor), gift preferences (adored/loved/liked gifts), variants, and the relationship story (`bondStories`: each episode's title and the bond rank it unlocks at; `unlocksMemorialLobby` marks the episode that unlocks the memorial lobby, `unlocksBondGear` the bond gear's episode; `title` is null for episodes not on Global yet, so use `titleJP`). Use the `...Label` fields, not the internal enum names, when talking to the user.",
      kind: "read",
      input: {
        student: studentIdentifier,
      },
    },
    ({ student }) => getStudent(student),
  );

  defineTool(
    server,
    "get_student_skills",
    {
      title: "Get student skills",
      description:
        "A student's skills (EX, basic, enhanced, sub, and weapon/gear upgrades) with per-level descriptions and effects. EX skills go to level 5; the few with a `maxLevel` of 6 need the last step of Mindscape Bloom for it (see `get_student_engrave`).",
      kind: "read",
      input: {
        student: studentIdentifier,
        ...studentSkillsSchema.shape,
      },
    },
    ({ student, ...options }) => getStudentSkills(student, options),
  );

  defineTool(
    server,
    "get_student_engrave",
    {
      title: "Get student Mindscape Bloom",
      description:
        "A student's Mindscape Bloom (`Engrave` in the game files, only on the Japanese server so far): 45 upgrade steps in three stages, each with its permanent stat bonuses, credits and materials, and what they all add up to (`totals`). A few students have a 46th step that raises their EX skill to level 6 (`unlocksExLevel6`) and takes their elephs. Materials are item ids, listed with their names in `items`. `name` is null until the Global server has it, so use `nameJP`; the `...Label` fields of stages and stats are unofficial translations.",
      kind: "read",
      input: {
        student: studentIdentifier,
      },
    },
    ({ student }) => getStudentEngrave(student),
  );

  defineTool(
    server,
    "search_gifts",
    {
      title: "Search gifts",
      description:
        "Search gifts by English or Japanese name. Each gift lists the students who adore, love, or like it.",
      kind: "read",
      input: giftSearchSchema.shape,
    },
    (input) => listGifts(input),
  );

  defineTool(
    server,
    "get_gift",
    {
      title: "Get gift",
      description: "One gift, including its description.",
      kind: "read",
      input: {
        giftId: idInput("Numeric gift id from `search_gifts`."),
      },
    },
    ({ giftId }) => getGift(giftId),
  );

  defineTool(
    server,
    "list_bond_ranks",
    {
      title: "List bond ranks",
      description:
        "The bond (relationship) EXP table: the total EXP each rank starts at (`totalExp`) and the EXP within it needed for the next rank (`rankExpRequired`, `null` at rank 100). Also tells which rank progress like `350 / 1465` belongs to: the one whose `rankExpRequired` is 1465 (a few low ranks share a value).",
      kind: "read",
      input: bondRanksSchema.shape,
    },
    (input) => listBondRanks(input),
  );

  defineTool(
    server,
    "list_banners",
    {
      title: "List banners",
      description:
        "The Global server's current and upcoming recruitment banners, with their pickup students. Ones that have ended aren't included.",
      kind: "read",
    },
    () => listBanners(),
  );

  defineTool(
    server,
    "get_roadmap",
    {
      title: "Get roadmap",
      description:
        "The projected Global server roadmap: banners, events, raids, and other content. It's long, so narrow it with `categories` and a date range.",
      kind: "read",
      input: roadmapSchema.shape,
    },
    (input) => getRoadmap(input),
  );

  defineTool(
    server,
    "list_missions",
    {
      title: "List missions",
      description:
        "Main story campaign missions with their AP cost, star goals, the fewest turns they can be cleared in (`fastestTurns`) and their drops (`probability` is 0 to 1). Use `drop` to find where an item drops, and `get_mission` for a mission's map and routes.",
      kind: "read",
      input: missionSearchSchema.shape,
    },
    (input) => listMissionSummaries(input),
  );

  defineTool(
    server,
    "get_mission",
    {
      title: "Get mission",
      description:
        "A main story campaign mission: AP cost, star goals, drops (`probability` is 0 to 1), its enemies, and the routes that clear it in the fewest turns in Concentrated Command. `routes` has up to three: `fastest`, `withBox` (also picks up the Pyroxene box) and `allStars` (also fights enough battles for the S rank star). Each route lists its teams (`A`, `B`, ...) with their start tile and the attack type to bring, then every turn: `start` (what map events did), `player` (each team's action in order), `enemy` (enemy phase) and `evacuations`. Directions are on the hex map as the game shows it (`upRight`, `right`, `downRight`, `downLeft`, `left`, `upLeft`). `mapImageUrl` is a picture of the map with the start tiles coloured by attack type; `url` is the mission's page with an animated guide.",
      kind: "read",
      input: {
        mission: idInput(
          "The mission's label: area and mission number, with `H` for Hard (`1-1`, `25-3H`).",
        ),
      },
    },
    ({ mission }) => getMissionDetail(mission),
  );
}
