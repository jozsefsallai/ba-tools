import type {
  EquipmentCategory,
  FurnitureCategory,
  ItemCategory,
  ItemRarity,
  MissionDifficulty,
  ParcelType,
  Terrain,
} from "~prisma";
import type { NameOverrides, SeedStudentInput } from "../../trigger/lib/common";

export type SyncLogger = {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
};

/** Where a sync reads the JP and Global game files from. */
type GameFilesOptions = {
  /** JP SQLCipher key; fetched from the JP gateway when omitted. */
  sqlcipherKey?: string;
  /** Global SQLCipher key; fetched from the Nexon gateway when omitted. */
  globalSqlcipherKey?: string;
  /** Nexon gateway region used to fetch the Global key (`na` by default). */
  globalRegion?: string;
  cacheDir: string;
  logger?: SyncLogger;
};

export type GameVersions = {
  jp: string;
  /** `null` when Global couldn't be loaded (see `warnings`). */
  global: string | null;
};

export type NewStudent = Omit<
  SeedStudentInput,
  "LinkedCharacterId" | "__nameOverrides"
> & {
  __nameOverrides: NameOverrides;
  baseVariantId: string | null;
};

export type ExistingStudents = {
  devNames: string[];
  characterIds: number[];
  maxDefaultOrder: number;
};

export type ListNewStudentsOptions = {
  sqlcipherKey?: string;
  existing: ExistingStudents;
  cacheDir: string;
  logger?: SyncLogger;
};

export type ListNewStudentsResult = {
  gameVersion: string;
  students: NewStudent[];
};

export type ListStudentsOptions = GameFilesOptions;

export type ListStudentsResult = {
  gameVersion: {
    jp: string;
    global: string;
  };
  /**
   * Every playable, released JP student by character id, shaped like
   * `listNewStudents`' (`DefaultOrder` only counts them). Students who are out on
   * Global (`IsReleased[1]`) have its names and English profile; the others have
   * no `en`, `tw` or `th` in `__nameOverrides`.
   */
  students: NewStudent[];
};

export type ListGiftsOptions = GameFilesOptions;

/** A gift (`ItemExcel` rows of `ItemCategory` Favor). */
export type GiftData = {
  /** `Gift.id` */
  id: number;
  names: Partial<Record<SkillLocale, string>>;
  descriptions: Partial<Record<SkillLocale, string>>;
  /** The icon texture (`Item_Icon_Favor_0`). */
  iconName: string;
  rarity: ItemRarity;
  /** Bond EXP before the student's preference counts. */
  expValue: number;
  /** See `FavorItem.tags`. */
  tags: string[];
};

export type ListGiftsResult = {
  gameVersion: {
    jp: string;
    global: string;
  };
  /** JP's released gifts. */
  gifts: GiftData[];
};

export type ListFavorItemsOptions = Pick<
  GameFilesOptions,
  "sqlcipherKey" | "cacheDir" | "logger"
>;

export type FavorItem = {
  /** Item id, the same as SchaleDB's and the `Gift` table's. */
  id: number;
  /** `Tag` enum names, spelled like SchaleDB's (`BC`, `iM`). */
  tags: string[];
};

export type ListFavorItemsResult = {
  gameVersion: string;
  items: FavorItem[];
};

export type ImageStudent = {
  devName: string;
  characterId: number;
  pathName: string;
};

/** A playable student, as the sprite links see them. */
export type SpriteStudent = ImageStudent & {
  /**
   * The family's base student's `pathName` (the `baseVariantId`, or the
   * student's own id). A family's students and non-playable variants are
   * linked to one another.
   */
  family: string;
  /** Matched against scenario characters' names to find non-playable variants. */
  firstNameJP: string;
  /** Release order (`defaultOrder`); a family's students are listed in it. */
  order: number;
};

/**
 * A reviewed scenario skeleton, keyed by its lowercased name without `_spr`
 * (`np0186`).
 */
export type SpriteVariantOverride = {
  /**
   * The family it belongs to, for skeletons the names don't tell apart
   * (Shiroko and Shiroko＊Terror); `null` leaves it out of the gallery.
   */
  family?: string | null;
  /** Hidden until the viewer reveals it. */
  spoiler?: boolean;
};

export type ExtractImageAssetsOptions = {
  sqlcipherKey?: string;
  students: ImageStudent[];
  outDir: string;
  cacheDir: string;
  logger?: SyncLogger;
  spineSprites?: boolean;
  memorialLobbies?: boolean;
  renderThreads?: number;
  /**
   * Students (and story-only variants) whose Spine assets are fetched and
   * rendered at the same time; 4 by default. Each holds its textures in memory.
   */
  concurrency?: number;
  reuseExisting?: boolean;
  /**
   * Every playable student. With it (and `spineSprites`), the run renders the
   * non-playable variants of `students`' families and updates the links in
   * every student's sprite manifest, including students it doesn't render.
   */
  spriteStudents?: SpriteStudent[];
  spriteVariantOverrides?: Record<string, SpriteVariantOverride>;
  /**
   * Reads a file already on the CDN (`null` when there's none). Needed with
   * `spriteStudents`: links are added to the published manifests of students
   * the run doesn't render, and variants already published aren't rendered again.
   */
  readPublished?: (key: string) => Promise<string | null>;
  /** Render non-playable variants again even when they're published. */
  refreshSpriteVariants?: boolean;
  /**
   * Render the variants of every family, not only `students`' (for a first
   * run, or after adding overrides), without rendering the students.
   */
  allSpriteVariants?: boolean;
  /**
   * Work out the students' new `ImageSources` (returned as `sources`). Needs
   * everything about them extracted (`spineSprites`, `memorialLobbies`,
   * `spriteStudents`) and `readPublished`.
   */
  recordSources?: boolean;
};

/**
 * `v2/images/sources.json`: what the published images were made from, so
 * `checkImageAssets` can tell what changed.
 */
export type ImageSources = {
  version: 1;
  /**
   * By `pathName`, a checksum of the game files behind the student's icons,
   * sprites (and the non-playable variants', on a family's base student) and
   * memorial lobbies.
   */
  students: Record<string, string>;
  /** The icon bundles taken whole: emblems, skills, effects, items, furniture. */
  shared: string | null;
};

export type CheckImageAssetsOptions = {
  sqlcipherKey?: string;
  students: SpriteStudent[];
  spriteVariantOverrides?: Record<string, SpriteVariantOverride>;
  readPublished: (key: string) => Promise<string | null>;
  cacheDir: string;
  logger?: SyncLogger;
};

export type CheckImageAssetsResult = {
  gameVersion: {
    jp: string;
    global: string;
  };
  /** `pathName`s of the students whose images are new, changed or unrecorded. */
  students: string[];
  sharedIcons: boolean;
  /**
   * Which of them have no recorded sources to compare with, so nothing says
   * whether their published images are outdated.
   */
  unrecorded: {
    students: string[];
    sharedIcons: boolean;
  };
};

/**
 * `v2/images/students/spine/<pathName>/manifest.json` for a student, and
 * `v2/images/students/spine/_other/<id>/manifest.json` for a non-playable
 * variant (`id` being its skeleton's lowercased name without `_spr`).
 */
export type StudentSpriteManifest = {
  /** 2 added `face`, 3 `related`, `spoiler` and `thumbnails`. */
  version: 1 | 2 | 3;
  gameVersion: string;
  skeleton: string;
  width: number;
  height: number;
  /** Expression names; `Idle_01` alone for skeletons without expressions. */
  sprites: string[];
  /**
   * Each sprite also has a 400px tall lossy thumbnail, `thumbs/<sprite>.webp`,
   * for galleries. The sprites themselves are lossless.
   */
  thumbnails?: boolean;
  /**
   * The center of the face in sprite pixels (from the top left), found from
   * the slots the expressions change. Missing before version 2, and for
   * skeletons with a single expression.
   */
  face?: {
    x: number;
    y: number;
  };
  /**
   * A student's family, to show after its own sprites: the other playable
   * students (`pathName`s, in release order), then the non-playable variants
   * (`_other` ids). Only on students' manifests, and only when there are any.
   */
  related?: {
    students: string[];
    others: string[];
  };
  /** A non-playable variant that gives away the story. */
  spoiler?: boolean;
};

export type MemorialLobbySkeleton = {
  name: string;
  /**
   * `main` is the character, `background` the scenery behind it and `scene`
   * any other skeleton the lobby shows (intro cutaways such as `Aru_Scene`,
   * props such as `Shigure_00`).
   */
  role: "main" | "background" | "scene";
  skel: string;
  atlas: string;
  textures: string[];
  animations: string[];
  /**
   * Where the skeleton sits, in the main skeleton's coordinates (Spine units,
   * y up). Absent for the main skeleton and for lobbies without scene data.
   */
  transform?: MemorialLobbyTransform;
  /** Draw order among the lobby's skeletons and effects (lower is drawn first). */
  order?: number;
  /**
   * For skeletons whose atlas pages are drawn apart (the game gives each
   * page's material a render queue, putting effects between a lobby's
   * background and its character): each page's queue, and each queue's place
   * in the draw order. `order` is the first layer's.
   */
  pageQueues?: Record<string, number>;
  layers?: {
    queue: number;
    order: number;
  }[];
  /** Whether the skeleton is shown before the timeline switches it. */
  active?: boolean;
};

export type MemorialLobbyTransform = {
  x: number;
  y: number;
  /** Degrees, counterclockwise. */
  rotation: number;
  scaleX: number;
  scaleY: number;
};

export type MemorialLobbyPoint = {
  x: number;
  y: number;
};

/**
 * A clip of the game's lobby clip system (`spineClipPool`): an animation with
 * the track it plays on and what happens around it.
 */
export type MemorialLobbyClip = {
  animation: string;
  track: number;
  loop: boolean;
  /** Mix into the clip, in seconds; `null` for the skeleton's default mix. */
  introMix: number | null;
  /** Mix out of the clip, in seconds; `null` for the skeleton's default mix. */
  outroMix: number | null;
  /** Index of the clip played once this one ends (`Pat_01_M` → `Pat_02_M`). */
  next: number | null;
  /** Indices of clips started along with this one (`Idle_01` → `Cloud_00_R`). */
  sync: number[];
  /**
   * For clips of the random idle pool (blinks, `Idle_01_R`): the delay before
   * the first play and the range of delays between plays, in seconds, and how
   * many extra times a play may repeat (double blinks).
   */
  random?: {
    firstDelay: number;
    minDelay: number;
    maxDelay: number;
    minExtraLoops: number;
    maxExtraLoops: number;
  };
  /** Touches are ignored while the clip plays. */
  blocksTouch: boolean;
};

export type MemorialLobbyController = {
  /** The skeleton the clips play on. */
  skeleton: string;
  clips: MemorialLobbyClip[];
  /** Indices of the idle loop clips. */
  idle: number[];
  /** Indices of the clips played at random times over the idle. */
  randomIdle: number[];
};

/**
 * A spot that reacts to touches: a box (`HairPatIK`, `EyeIK`, `PinchIK`, ...)
 * that, while pressed, drags a bone towards the pointer within limits and
 * plays a clip.
 */
export type MemorialLobbyTouchArea = {
  /** The game object's name, e.g. `HairPatIK` or `EyeIK`. */
  name: string;
  kind: "pat" | "look" | "pinch" | "poke" | "hand" | "body" | "other";
  /** The box's corners, in the main skeleton's coordinates (y up). */
  area: MemorialLobbyPoint[];
  /** The dragged bone, or `null` for areas that only play a clip. */
  bone: string | null;
  /**
   * The bone's resting position and the box it can be dragged within, in
   * its parent bone's coordinates (Spine units).
   */
  origin: MemorialLobbyPoint | null;
  min: MemorialLobbyPoint | null;
  max: MemorialLobbyPoint | null;
  /** How quickly the bone follows the pointer, and returns once released (0–1 per frame at 60 fps). */
  dragSpeed: number;
  releaseSpeed: number;
  /** Seconds the press has to last before the clip plays. */
  triggerDelay: number;
  /** Indices into the controller's clips. */
  clip: number | null;
  endClip: number | null;
};

/** An animation the intro timeline plays on a skeleton. */
export type MemorialLobbyTimelineClip = {
  skeleton: string;
  track: number;
  animation: string;
  start: number;
  duration: number;
  /** Where in the animation the clip starts, in seconds. */
  clipIn: number;
  loop: boolean;
  mixDuration: number;
  /** Keeps playing after the clip's end (the idle loop the intro hands over to). */
  holdAfterEnd: boolean;
};

export type MemorialLobbyActivation = {
  skeleton: string;
  /** Visibility changes, in time order. */
  keys: {
    time: number;
    active: boolean;
  }[];
};

/**
 * Where a skeleton is over the intro, in the main skeleton's resting
 * coordinates (the main skeleton's own keys are relative to where it rests).
 * Each key holds until the next: intros swap skeletons in and out of view by
 * moving them off screen.
 */
export type MemorialLobbyTimelineTransform = {
  skeleton: string;
  keys: ({
    time: number;
  } & MemorialLobbyTransform)[];
};

/** The intro: a Unity timeline the game plays when the lobby opens. */
export type MemorialLobbyTimeline = {
  duration: number;
  /** When the lobby's buttons (and touches) come back, if the timeline says. */
  interactiveAt: number | null;
  clips: MemorialLobbyTimelineClip[];
  activations: MemorialLobbyActivation[];
  transforms: MemorialLobbyTimelineTransform[];
};

/**
 * A particle system setting that can vary (Unity's MinMaxCurve): a constant,
 * a random value between two constants, or a curve over a 0–1 time (the
 * particle's age, or the system's loop for emission) times `scale`,
 * optionally random between two curves. Curves are flat key lists:
 * `[time, value, inSlope, outSlope, ...]`; a slope of ±1e9 is a step.
 */
export type MemorialLobbyCurve =
  | number
  | {
      min: number;
      max: number;
    }
  | {
      scale: number;
      curve: number[];
      minCurve?: number[];
    };

export type MemorialLobbyColor = [
  r: number,
  g: number,
  b: number,
  a: number,
];

/** Color keys `[time, r, g, b, ...]` and alpha keys `[time, a, ...]`. */
export type MemorialLobbyGradient = {
  colors: number[];
  alphas: number[];
  /** Keys hold until the next one instead of blending. */
  fixed?: true;
};

/** Unity's MinMaxGradient. */
export type MemorialLobbyColorValue =
  | {
      color: MemorialLobbyColor;
    }
  | {
      colors: [
        MemorialLobbyColor,
        MemorialLobbyColor,
      ];
    }
  | {
      gradient: MemorialLobbyGradient;
    }
  | {
      gradients: [
        MemorialLobbyGradient,
        MemorialLobbyGradient,
      ];
    }
  /** A random color picked from the gradient. */
  | {
      randomGradient: MemorialLobbyGradient;
    };

export type MemorialLobbyVector = [
  x: number,
  y: number,
  z: number,
];

/**
 * A Unity particle system, with the modules lobbies use. Distances are in the
 * effect's own space, times in seconds and angles in radians unless noted.
 */
export type MemorialLobbyParticleSystem = {
  duration: number;
  looping: boolean;
  /** Starts as if it had already run for a loop. */
  prewarm: boolean;
  /** Starts whenever its game object is switched on. */
  playOnAwake: boolean;
  startDelay: MemorialLobbyCurve;
  simulationSpeed: number;
  maxParticles: number;
  /** Particles stay where they were emitted instead of following the effect. */
  worldSpace: boolean;
  /**
   * Ring buffer mode: particles outlive their lifetime until replaced (by
   * new ones past `maxParticles`), either paused at its end or looping
   * through part of it (`range`, 0–1 of the lifetime). Mika (Swimsuit)'s halo.
   */
  ringBuffer: {
    loop: boolean;
    range: [
      number,
      number,
    ];
  } | null;
  /**
   * Maps world vectors (velocities and forces flagged `world`, gravity) into
   * the effect's space: a 3x3 matrix, row by row. World units are the
   * prefab's screen units.
   */
  worldToLocal: number[];
  start: {
    lifetime: MemorialLobbyCurve;
    speed: MemorialLobbyCurve;
    size: MemorialLobbyCurve;
    /** Set when width and height are separate. */
    sizeY: MemorialLobbyCurve | null;
    rotation: MemorialLobbyCurve;
    /** Rotations around x and y as well, for 3D (mesh) particles. */
    rotation3D:
      | [
          MemorialLobbyCurve,
          MemorialLobbyCurve,
        ]
      | null;
    /** Share of particles that rotate the other way. */
    flipRotation: number;
    color: MemorialLobbyColorValue;
    gravity: MemorialLobbyCurve;
  };
  emission: {
    /** Particles per second, over the loop. */
    rate: MemorialLobbyCurve;
    bursts: {
      time: number;
      count: MemorialLobbyCurve;
      /** 0 repeats the burst every `interval` for as long as the system runs. */
      cycles: number;
      interval: number;
      probability: number;
    }[];
  } | null;
  shape: {
    /**
     * Unity's ParticleSystemShapeType: 0 sphere, 2 hemisphere, 4 cone,
     * 5 box, 8 cone volume, 10 circle, 12 edge, 15 box shell, 16 box edge,
     * 17 donut, 18 rectangle, ...
     */
    type: number;
    position: MemorialLobbyVector;
    /** Degrees. */
    rotation: MemorialLobbyVector;
    scale: MemorialLobbyVector;
    radius: number;
    /** 0 emits from the surface only, 1 from the whole volume. */
    radiusThickness: number;
    /** Cone angle, degrees. */
    angle: number;
    /** Degrees. */
    arc: number;
    length: number;
    boxThickness: MemorialLobbyVector;
    donutRadius: number;
    randomDirection: number;
    sphericalDirection: number;
    randomPosition: number;
    alignToDirection: boolean;
  } | null;
  velocity: {
    x: MemorialLobbyCurve;
    y: MemorialLobbyCurve;
    z: MemorialLobbyCurve;
    /** Radians per second around each axis. */
    orbital: [
      MemorialLobbyCurve,
      MemorialLobbyCurve,
      MemorialLobbyCurve,
    ];
    offset: [
      MemorialLobbyCurve,
      MemorialLobbyCurve,
      MemorialLobbyCurve,
    ];
    radial: MemorialLobbyCurve;
    speedModifier: MemorialLobbyCurve;
    world: boolean;
  } | null;
  limitVelocity: {
    speed: MemorialLobbyCurve;
    /** Share of the excess speed removed per second. */
    dampen: number;
    drag: MemorialLobbyCurve;
    world: boolean;
  } | null;
  force: {
    x: MemorialLobbyCurve;
    y: MemorialLobbyCurve;
    z: MemorialLobbyCurve;
    world: boolean;
  } | null;
  /** Multiplies the start color over the particle's life. */
  color: MemorialLobbyColorValue | null;
  /** Multiplies the start size over the particle's life. */
  size: {
    x: MemorialLobbyCurve;
    y: MemorialLobbyCurve | null;
  } | null;
  /** Rotation speed over the particle's life. */
  rotation: MemorialLobbyCurve | null;
  textureSheet: {
    tilesX: number;
    tilesY: number;
    /** 0–1 over the sheet (or row), over the particle's life. */
    frame: MemorialLobbyCurve;
    startFrame: MemorialLobbyCurve;
    cycles: number;
    /** A single row: its index, or `random` for a random row per particle. */
    row: number | "random" | null;
  } | null;
  /** Values the material's shader reads (UV offsets, dissolve), per stream. */
  customData:
    | (
        | {
            vector: MemorialLobbyCurve[];
          }
        | {
            color: MemorialLobbyColorValue;
          }
        | null
      )[]
    | null;
  renderer: {
    mode:
      | "billboard"
      | "stretched"
      | "horizontal"
      | "vertical"
      | "mesh"
      | "none";
    /** Billboards face the camera (`view`) or turn with the effect (`local`). */
    alignment: "view" | "world" | "local" | "facing" | "velocity";
    lengthScale: number;
    velocityScale: number;
    pivot: MemorialLobbyVector;
    flip: MemorialLobbyVector;
    /** Size limits as a share of the screen height. */
    minSize: number;
    maxSize: number;
    /** Indices into the lobby's meshes, for `mesh` mode. */
    meshes: number[];
    /** Index into the lobby's materials. */
    material: number | null;
  };
};

/**
 * Something drawn besides the skeletons: a particle system or a textured
 * mesh (Hanako's fountain), following a bone or a skeleton.
 */
export type MemorialLobbyEffect = {
  /** The game object's name. */
  name: string;
  /** The skeleton it follows, and the bone, if any. */
  skeleton: string;
  bone: string | null;
  /**
   * Maps the effect's space (3D) into the bone's (or the skeleton's) Spine
   * coordinates (y up), dropping depth: two rows of four,
   * `x' = m0·x + m1·y + m2·z + m3`, `y' = m4·x + m5·y + m6·z + m7`.
   */
  matrix: number[];
  /** Draw order among the lobby's skeletons and effects (lower is drawn first). */
  order: number;
  /** Whether it's shown before the timeline switches it. */
  active: boolean;
  particles?: MemorialLobbyParticleSystem;
  mesh?: {
    mesh: number;
    material: number | null;
  };
};

/**
 * A material of an effect: its shader, which lobbies' effects shaders take
 * textures, colors and numbers from, as the game sets them.
 */
export type MemorialLobbyMaterial = {
  name: string;
  /** E.g. `DSFX/FX_SHADER_Additive_0`. */
  shader: string;
  /** Render queue; ties in sorting order are broken by it. */
  queue: number;
  textures: Record<
    string,
    {
      texture: string;
      scale: [
        number,
        number,
      ];
      offset: [
        number,
        number,
      ];
      /** The texture clamps at its edges instead of repeating. */
      clamp?: true;
      /** The texture holds data (noise, masks) rather than sRGB color. */
      linear?: true;
      /** The texture has no alpha channel: its brightness is its opacity. */
      opaque?: true;
    }
  >;
  colors: Record<string, MemorialLobbyColor>;
  floats: Record<string, number>;
};

export type MemorialLobbyMesh = {
  name: string;
  /** `[x, y, z, ...]` */
  positions: number[];
  /** `[u, v, ...]` */
  uvs: number[];
  /** `[r, g, b, a, ...]`, 0–1. */
  colors: number[] | null;
  /** Triangles. */
  indices: number[];
};

export type MemorialLobbyCorner =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

/** Where a talk's text bubble goes on the game's 2732x2048 screen. */
export type MemorialLobbyBubble = MemorialLobbyPoint & {
  /** The bubble's corner at `x`, `y` (from the screen's center, y up); it grows away from it. */
  corner: MemorialLobbyCorner;
  /** The corner its tail is at, nearly always the same one. */
  tail: MemorialLobbyCorner;
};

/** What the lobby's Unity prefab adds to its skeletons. */
export type MemorialLobbyScene = {
  /** The game's 2732x2048 screen, in the main skeleton's coordinates (y up). */
  camera: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  controller: MemorialLobbyController | null;
  touch: MemorialLobbyTouchArea[];
  timeline: MemorialLobbyTimeline | null;
  /** The text bubbles for what the student says and thinks; absent in older manifests. */
  bubbles?: {
    talk: MemorialLobbyBubble;
    think: MemorialLobbyBubble;
  } | null;
  /**
   * The file holding the lobby's effects (`MemorialLobbyEffects`), kept apart
   * from the manifest for its size; absent for lobbies without effects.
   */
  effects?: string;
};

/** A lobby's effects and what they draw with. */
export type MemorialLobbyEffects = {
  version: 1;
  effects: MemorialLobbyEffect[];
  materials: MemorialLobbyMaterial[];
  meshes: MemorialLobbyMesh[];
  /**
   * When the intro timeline switches effects on and off, by index into
   * `effects`. A particle system switched on starts over.
   */
  switches: {
    effect: number;
    keys: {
      time: number;
      active: boolean;
    }[];
  }[];
};

export type MemorialLobby = {
  id: number;
  prefab: string;
  skeletons: MemorialLobbySkeleton[];
  /** Absent when the lobby's prefab couldn't be read. */
  scene?: MemorialLobbyScene;
  /** Other versions of the lobby, which only Global has. */
  variants?: MemorialLobbyVariant[];
};

/**
 * `global` replaces the lobby on Global: Seia's, whose talks are animated to
 * Global's own recordings. `teen` is a toned-down one for teen-rated clients
 * (Ako, Izumi (Swimsuit)).
 */
export type MemorialLobbyVariantKind = "global" | "teen";

/** Its files are in the `<kind>/` folder next to the lobby's. */
export type MemorialLobbyVariant = Omit<MemorialLobby, "id" | "variants"> & {
  kind: MemorialLobbyVariantKind;
  /** Global's game version, as the manifest's is JP's. */
  gameVersion: string;
};

export type MemorialLobbyManifest = {
  /**
   * 4 adds spawned prefabs, Control clips, ring buffers and 3D rotations to
   * effects; 3 adds effects; 2 has scene data without them.
   */
  version: 2 | 3 | 4;
  gameVersion: string;
  lobbies: MemorialLobby[];
};

export type ExtractedImage = {
  key: string;
  path: string;
};

export type ExtractImageAssetsResult = {
  gameVersion: string;
  files: ExtractedImage[];
  /**
   * `v2/images/sources.json` (`ImageSources`), with `recordSources`. Upload it
   * after `files`, so a failed upload doesn't mark its students as published.
   */
  sources: ExtractedImage | null;
  missing: string[];
  warnings: string[];
};

export type ExtractAudioAssetsOptions = GameFilesOptions & {
  /** Students whose voice lines are published; none publishes only the BGM. */
  students: ImageStudent[];
  /** Publish the BGM too (on by default). */
  bgm?: boolean;
  outDir: string;
  /**
   * Reads a file already on the CDN (`null` when there's none). The run reads
   * the sources it published before (`AudioSources`) through it and skips the
   * ones that haven't changed; without it, everything is extracted.
   */
  readPublished?: (key: string) => Promise<string | null>;
  /** Extract every file again, even the ones whose source hasn't changed. */
  fresh?: boolean;
  /** Students whose files are downloaded at the same time; 6 by default. */
  concurrency?: number;
};

export type ExtractAudioAssetsResult = {
  gameVersion: {
    jp: string;
    global: string;
  };
  /**
   * The audio files and manifests written to `outDir`. Audio whose source
   * hasn't changed since the last run isn't extracted again, so only new and
   * changed files are listed; manifests are always rewritten.
   */
  files: ExtractedImage[];
  /**
   * `v2/audio/sources.json` (`AudioSources`). Upload it after `files`, so a
   * failed upload doesn't mark its sources as published.
   */
  sources: ExtractedImage;
  missing: string[];
  warnings: string[];
};

export type CheckAudioAssetsOptions = GameFilesOptions & {
  students: ImageStudent[];
  readPublished: (key: string) => Promise<string | null>;
};

export type CheckAudioAssetsResult = {
  gameVersion: {
    jp: string;
    global: string;
  };
  /** The versions the published transcripts and BGM tracks come from. */
  publishedVersion: BgmManifest["gameVersion"] | null;
  /** Nothing has been published yet, so everything counts as changed. */
  isFirstRun: boolean;
  /** `pathName`s of the students with new or changed voice files. */
  students: string[];
  /** New or changed BGM files, by name. */
  bgm: string[];
};

/**
 * `v2/audio/sources.json`: the game file each published audio file came from,
 * with its checksum, so later runs can skip the ones that haven't changed.
 * Keyed by the CDN folder the files went to and the source's path.
 */
export type AudioSources = {
  version: 1;
  sources: Record<
    string,
    {
      /** `crc32:<n>` for JP's files, `md5:<hex>` for Global's. */
      checksum: string;
    }
  >;
  /**
   * The versions each student's published transcripts come from. They change
   * without a new audio file, so the checksums don't tell. `base` is for students
   * no run has gone through since this is recorded.
   */
  transcripts?: {
    base: BgmManifest["gameVersion"] | null;
    students: Record<string, BgmManifest["gameVersion"]>;
  };
};

/**
 * Where a voice line's audio is: `v2/audio/voice/<folder>/<pathName>/<name>.ogg`.
 * `jp-global` is Global's Japanese recording, only published where it differs
 * from JP's (Seia's lines were recorded again for Global).
 */
export type VoiceAudioFolder = "jp" | "kr" | "jp-global";

/** What a voice line says, in each language the game files have it in. */
export type VoiceTranscript = Partial<Record<SkillLocale, string>>;

export type StudentVoiceLine = {
  /** The game's file name, lowercased and without `.ogg` (`aru_lobby_1`). */
  name: string;
  audio: VoiceAudioFolder[];
  /**
   * The game's voice group, without `CVGroup_` (`UILobby_Idle1`, `ExSkill_1`,
   * `Battle_Buffed_1`); `null` for memorial lobby lines (see `talk`) and lines
   * no table names.
   */
  group: string | null;
  /**
   * Line breaks are the game's (`\n`), and `[USERNAME]` stands for the
   * player's name. `null` when no table has text for the line (battle shouts,
   * minigames) or, for memorial lobby lines, when the talk's subtitles don't
   * split by file (see `talks`).
   */
  transcript: VoiceTranscript | null;
  /** The memorial lobby talk the line belongs to (`StudentVoiceManifest.talks`). */
  talk?: number;
};

/**
 * A memorial lobby talk: the `Talk_<nn>_M` animation plays its lines through
 * Spine events while the game shows its subtitles one after another.
 * Subtitles and lines don't always pair up one to one.
 */
export type MemorialLobbyTalk = {
  /** The dialog group, the `<nn>` of `Talk_<nn>_M`. */
  group: number;
  /** Names of the lines it plays, in order. */
  lines: string[];
  subtitles: {
    text: VoiceTranscript;
    /** How long the subtitle shows with the Japanese voice, in ms. */
    duration: number;
    /** With the Korean voice, in ms; `null` when Global doesn't have it. */
    durationKr: number | null;
    think?: true;
  }[];
};

/** `v2/audio/voice/<pathName>/manifest.json` */
export type StudentVoiceManifest = {
  version: 1;
  gameVersion: {
    jp: string;
    global: string;
  };
  /** Every line in the student's voice files, by name. */
  lines: StudentVoiceLine[];
  talks: MemorialLobbyTalk[];
};

/** One of the game's BGM ids; a file can be several, with different loops. */
export type BgmTrack = {
  id: number;
  /** The file, lowercased and without `.ogg`: `v2/audio/bgm/<name>.ogg`. */
  name: string;
  volume: number;
  /**
   * The part the game repeats, in seconds; `end` is `null` when it runs to
   * the end of the file. `null` when the whole file loops.
   */
  loop: {
    start: number;
    end: number | null;
  } | null;
};

/** `v2/audio/bgm/manifest.json` */
export type BgmManifest = {
  /** 2 adds `memorialLobbies`. */
  version: 1 | 2;
  gameVersion: {
    jp: string;
    global: string;
  };
  /** Every BGM file, by name, including ones no track uses. */
  files: string[];
  /** JP's tracks, then the ones only Global has. */
  tracks: BgmTrack[];
  /** The BGM id each memorial lobby plays, by the lobby's `MemorialLobby.id`. */
  memorialLobbies?: Record<string, number>;
};

export type SkillLocale = "en" | "jp" | "kr" | "tw" | "th";

/** The skill slot the game shows a skill in (Prisma's `SkillType`). */
export type SkillSlotType = "EX" | "Basic" | "Enhanced" | "Sub";

/** `Special` is the game's `Dummy` (student-specific states), `Glossary` its `None`. */
export type SkillEffectCategory =
  | "Buff"
  | "Debuff"
  | "CrowdControl"
  | "Heal"
  | "Special"
  | "Glossary";

/**
 * `Default`: in the student's skill list. `Form`: only in a stance other than the
 * first. `SelectEx`: one of the EX skills a select card offers. `Additional`: shown
 * by another skill's tooltip (riding, summons).
 */
export type StudentSkillSource = "Default" | "Form" | "SelectEx" | "Additional";

/**
 * A skill's name and description in one locale. Templates use this markup:
 * `{p:N}` parameter N (`params[level - 1][N]`), `{e:EFFECT}...{/e}` an effect,
 * `{s:STAT}...{/s}` a stat, `{d:EFFECT:N}` an effect's suffix (its `suffix` with
 * parameter N); `{{` is a literal `{`.
 */
export type SkillTextData = {
  name: string;
  /** Distinct description templates; empty when the skill has no description. */
  templates: string[];
  /** Per internal level, the index into `templates`. */
  levelTemplates: number[];
  /** Per internal level, the parameter values as the game shows them ("29.1%", "30 sec"). */
  params: string[][];
  /** For `SelectEx` skills, when the card offers it ("When used on an enemy"). */
  useCondition: string | null;
};

export type StudentSkillData = {
  /** `${studentId}:${groupId}` */
  id: string;
  /** `Student.id` */
  studentId: string;
  groupId: string;
  type: SkillSlotType;
  source: StudentSkillSource;
  sortOrder: number;
  /** Stances the skill is available in. */
  formIndices: number[];
  /** 2: needs the Exclusive Weapon at 2★ (Enhanced+). */
  requiredWeaponGrade: number;
  /** 2: needs the bond gear at T2 (Basic+/Sub+). */
  requiredGearTier: number;
  /** The skill this one replaces once unlocked. */
  upgradeOfId: string | null;
  /** The select card (`SelectEx`) or the skill whose tooltip shows it (`Additional`). */
  parentId: string | null;
  iconName: string;
  /**
   * EX skills whose card shows another portrait than the student's default
   * one: its texture name (`Skill_Portrait_CH0230_01`), published at
   * `v2/images/skill-portraits/variants/{cardTexture}.png`. Skills sharing a
   * texture show the same card.
   */
  cardTexture: string | null;
  /**
   * Highest level in the game: 10, or 5 for EX skills. Students whose
   * Engrave raises their EX skill have 6, and only reach it with that.
   */
  maxLevel: number;
  /** Levels in the data, which can be more than `maxLevel`. */
  levelCount: number;
  /** Cost per internal level. */
  costs: number[];
  stats: string[];
  effectIds: string[];
  texts: Partial<Record<SkillLocale, SkillTextData>>;
};

export type SkillEffectTextData = {
  name: string;
  description: string | null;
  /** E.g. `[0]秒間持続`, where `[0]` is the `{d:...}` parameter. */
  suffix: string | null;
  /** `false` for names that come from `effectNames` rather than the game. */
  isOfficial: boolean;
};

export type SkillEffectData = {
  /** The effect key (`Buff_StatChange_AttackPower`) when known, else `0x` + its hash. */
  id: string;
  /** xxHash32 of the effect key. */
  hash: number;
  category: SkillEffectCategory;
  /** E.g. `Buff_ATK` (the `Combat_Icon_` sprite). */
  iconName: string | null;
  filterable: boolean;
  texts: Partial<Record<SkillLocale, SkillEffectTextData>>;
};

export type SkillStudent = {
  /** `Student.id` */
  pathName: string;
  characterId: number;
  devName: string;
};

export type ExtractStudentSkillsOptions = GameFilesOptions & {
  students: SkillStudent[];
  /**
   * Effect names for locales the game has no glossary for yet, by icon name
   * (`Buff_ATK`). They are used to mark effects in those descriptions.
   */
  effectNames?: Partial<Record<SkillLocale, Record<string, string>>>;
};

export type ExtractStudentSkillsResult = {
  gameVersion: GameVersions;
  effects: SkillEffectData[];
  skills: StudentSkillData[];
  missing: string[];
  warnings: string[];
};

/** One episode of a student's relationship (bond) story. */
export type BondStoryEpisodeData = {
  /** `${studentId}:${episode}` */
  id: string;
  /** `Student.id` */
  studentId: string;
  /** Position in the student's relationship story, from 1. */
  episode: number;
  /** The bond rank the episode unlocks at. */
  favorRank: number;
  /**
   * The episode's title. JP and KR come from JP, EN, TW and TH from Global, so
   * episodes Global doesn't have yet have no EN/TW/TH title.
   */
  titles: Partial<Record<SkillLocale, string>>;
  /** Whether Global's files have the episode. */
  isReleasedGlobal: boolean;
  /** Reading the episode unlocks the student's memorial lobby. */
  unlocksMemoryLobby: boolean;
  /** The episode is the bond gear's: it opens at the rank the gear unlocks at. */
  unlocksBondGear: boolean;
};

export type ExtractBondStoriesOptions = GameFilesOptions & {
  students: SkillStudent[];
};

export type ExtractBondStoriesResult = {
  gameVersion: GameVersions;
  /** By student, in episode order. */
  episodes: BondStoryEpisodeData[];
  /** devNames of students without a relationship story. */
  missing: string[];
  warnings: string[];
};

// Engrave is the game's internal name for Mindscape Bloom. The code uses it because
// the English name may still change before it's released on Global.

/** `EngraveStage`: Career Counseling, Self-Analysis and Original Memories. */
export type EngraveStage = "Talent" | "InnerPsyche" | "Inherent";

export type EngraveGrade = "Start" | "Normal" | "Rare" | "Unique" | "KeyStone";

/**
 * `EquipmentOptionType`s Engrave raises. `MaxHP_Base`, `AttackPower_Base`,
 * `DefensePower_Base`, `HealPower_Base`, `DodgePoint_Base` and `RegenCost_Base` are
 * flat; the others are in hundredths of a percent (341 is 3.41%).
 */
export type EngraveStatType =
  | "MaxHP_Base"
  | "MaxHP_Coefficient"
  | "AttackPower_Base"
  | "AttackPower_Coefficient"
  | "DefensePower_Base"
  | "HealPower_Base"
  | "HealPower_Coefficient"
  | "DodgePoint_Base"
  | "RegenCost_Base"
  | "HealRate_Base"
  | "EnhanceExDamageRate_Base"
  | "EnhanceBasicsDamageRate_Base"
  | "ReduceResistDamagedRate_Base"
  | "AddDamageRatioSynergyBulletType_Base"
  | "AddStreetTerrainFactor_Base"
  | "AddOutdoorTerrainFactor_Base"
  | "AddIndoorTerrainFactor_Base"
  | "ExtendBuffDuration_Base"
  | "ExtendDebuffDuration_Base"
  | "ExtendCrowdControlDuration_Base"
  | "AddSummonedObstacleDamagedRatio_Base";

/** One step of Engrave. Everything here is the same for every student. */
export type EngraveStepData = {
  /** From 1. 46 is the one that raises the EX skill to level 6. */
  step: number;
  stage: EngraveStage;
  /**
   * JP and KR come from JP, EN, TW and TH from Global, so they are missing until
   * Global has Engrave.
   */
  stageNames: Partial<Record<SkillLocale, string>>;
  grade: EngraveGrade;
  names: Partial<Record<SkillLocale, string>>;
  credits: number;
  /** How many of each of the student's `materialIds` it takes. */
  materials: number[];
  elephs: number;
};

export type EngraveBonus = {
  step: number;
  stat: EngraveStatType;
  value: number;
};

export type StudentEngraveData = {
  /** `Student.id` */
  studentId: string;
  /**
   * Item ids of the notes, diaries, letter papers and letters it takes, in that
   * order. Their color goes by the student's attack type.
   */
  materialIds: number[];
  /** Whether the student has step 46, which raises the EX skill to level 6. */
  unlocksExLevel6: boolean;
  /** Item id of the elephs step 46 takes; `null` for students without it. */
  elephId: number | null;
  bonuses: EngraveBonus[];
};

export type ExtractEngraveOptions = GameFilesOptions & {
  students: SkillStudent[];
};

export type ExtractEngraveResult = {
  gameVersion: GameVersions;
  steps: EngraveStepData[];
  students: StudentEngraveData[];
  /** devNames of students without Engrave. */
  missing: string[];
  warnings: string[];
};

export type StoryType = "main" | "group" | "mini" | "event" | "bond";

export type StoryLine =
  | {
      kind: "dialogue";
      /** `null` when the game's name table has no entry for the speaker. */
      speaker: string | null;
      /** E.g. `Tea Party`. */
      affiliation: string | null;
      text: string;
      /** The player choice this line answers, when the story branches. */
      selectionGroup?: number;
    }
  | {
      /** Unvoiced narration. */
      kind: "narration";
      text: string;
      selectionGroup?: number;
    }
  | {
      /** Text shown over the scene. */
      kind: "caption";
      text: string;
      selectionGroup?: number;
    }
  | {
      /** A line Sensei always says. */
      kind: "sensei";
      text: string;
    }
  | {
      /** A line the player can pick for Sensei. */
      kind: "choice";
      text: string;
      option: number;
    };

/** A stretch of story in one place, split on title cards, locations and backgrounds. */
export type StoryScene = {
  location: string | null;
  lines: StoryLine[];
};

export type StoryEpisode = {
  /** E.g. `main:3:4:12`, `main:100:2:ev821:3`, `event:801:4`, `bond:10000:2`. */
  id: string;
  type: StoryType;
  /** E.g. `main:3:4`, `event:801`, `bond:10000`. */
  chapterId: string;
  /** `1. Foreclosure Task Force`; only main stories have volumes. */
  volumeTitle: string | null;
  /** The chapter, event or `<student>'s Bond Story`. */
  chapterTitle: string | null;
  title: string | null;
  /** The game's digest of this episode. */
  summary: string | null;
  /**
   * Position in the chapter. Episodes of an event that branches out of a main
   * chapter sort between the main episodes around them: 20, 20.001, 20.002, 21.
   */
  order: number;
  /** The event a main episode was told through, for branch events. */
  branchEventTitle: string | null;
  /** `yyyy-MM-dd HH:mm:ss`; `null` when the story isn't tied to a release date. */
  openDate: string | null;
  /** Student, for bond stories. */
  characterId: number | null;
  scenes: StoryScene[];
};

export type ExtractStoriesOptions = {
  /** Global SQLCipher key; fetched from the Nexon gateway when omitted. */
  globalSqlcipherKey?: string;
  /** Nexon gateway region used to fetch the Global key (`na` by default). */
  globalRegion?: string;
  /** All types when omitted. */
  storyTypes?: StoryType[];
  cacheDir: string;
  logger?: SyncLogger;
};

export type ExtractStoriesResult = {
  gameVersion: string;
  episodes: StoryEpisode[];
  /** Script groups with text that no story table points to. */
  unmapped: {
    groups: number;
    characters: number;
    sampleGroupIds: number[];
  };
  warnings: string[];
};

/** A period in UTC, as ISO 8601 strings. */
export type ContentPeriod = {
  start: string;
  end: string;
};

export type UpcomingRaidKind =
  | "raid"
  | "eliminateRaid"
  | "multiFloorRaid"
  | "timeAttackDungeon";

/** One of the three bosses of a Grand Assault season. */
export type UpcomingRaidRoom = {
  /** E.g. `Goz_Indoor_HeavyArmor`. */
  bossGroup: string;
  /** The game's `ArmorType` names, e.g. `HeavyArmor`. */
  armorTypes: string[];
  hasTorment: boolean;
  hasLunatic: boolean;
};

/** A Total Assault, Grand Assault, Final Restriction Release or Joint Firing Drill season. */
export type UpcomingRaid = {
  kind: UpcomingRaidKind;
  /** The JP season id; Global numbers its seasons differently. */
  seasonId: number;
  /**
   * The game's name for the boss: `RaidBossGroupType` for raids (`Binah`, `HOD`,
   * `EN0023`), the boss group without its armor suffix for Final Restriction
   * Release (`EN0008`), and the drill type for drills (`Defense`).
   */
  boss: string;
  /** The season's boss groups as the game lists them; three for a Grand Assault. */
  bossGroups: string[];
  /** The boss's `BulletType` on the hardest difficulty; empty for drills. */
  attackTypes: string[];
  /** The boss's `ArmorType`s; for a Grand Assault, see `rooms` instead. */
  armorTypes: string[];
  /** `StageTopography` names: `Street`, `Outdoor`, `Indoor`. */
  terrains: string[];
  /** Only for a Grand Assault. */
  rooms: UpcomingRaidRoom[];
  jp: ContentPeriod;
  /** Global's own dates for this season, once its files have them. */
  global: ContentPeriod | null;
  /**
   * `true` for a season that hasn't started and repeats the one before it: the
   * game files hold a copy of the last season until the next one is announced.
   */
  tentative: boolean;
};

export type UpcomingEventKind = "event" | "rerun" | "permanent" | "mini";

export type UpcomingEvent = {
  /** `EventContentId` */
  id: number;
  /** For reruns and permanent copies, the original event; otherwise `null`. */
  originalId: number | null;
  kind: UpcomingEventKind;
  /** For the recurring mini event, which run this is (`60019` is 19). */
  season: number | null;
  nameJp: string | null;
  /** From Global, so `null` until Global's files have the event. */
  nameEn: string | null;
  /** Character ids of the students the event's stages give away. */
  rewardCharacterIds: number[];
  jp: ContentPeriod;
  global: ContentPeriod | null;
};

export type UpcomingChapterPart = {
  openDate: string;
  episodeCount: number;
};

export type UpcomingChapter = {
  /** `{ModeType}_{SubType}_{VolumeId}_{ChapterId}`, e.g. `Main_Series2_3_1`. */
  id: string;
  /** `Main`, `SpecialOperation`, `Sub`, `Mini` or `Prologue`. */
  modeType: string;
  subType: string;
  volumeId: number;
  chapterId: number;
  nameJp: string | null;
  nameEn: string | null;
  episodeCount: number;
  /**
   * Position among the chapters of its mode type, oldest first. JP has no
   * release dates, but its table is chronological within a mode type.
   */
  order: number;
  /** When the chapter opens on Global, once its files have it. */
  globalOpenDate: string | null;
  /**
   * The volume as the game shows it, where that differs from `volumeId`
   * (`Main_Series2_3_1` is shown as volume `2`); empty otherwise.
   */
  displayVolumeId: string;
  /**
   * The batches Global releases the chapter's episodes in, oldest first: a
   * chapter can come out in parts weeks apart. Empty until Global's files have
   * the chapter. JP has no dates, so there a new part only shows as
   * `episodeCount` growing.
   */
  globalParts: UpcomingChapterPart[];
};

export type ExtractUpcomingContentOptions = GameFilesOptions & {
  /** Leaves out seasons and events that started before this; a year ago by default. */
  since?: Date;
  /** How many chapters to keep per mode type (10 by default). */
  chapterLimit?: number;
};

export type ExtractUpcomingContentResult = {
  gameVersion: GameVersions;
  /** Oldest first within a kind. */
  raids: UpcomingRaid[];
  /** Oldest first. */
  events: UpcomingEvent[];
  chapters: UpcomingChapter[];
  warnings: string[];
};

export type JpMaintenance = {
  start: string;
  end: string;
  /** Whether the maintenance window covers the current time. */
  ongoing: boolean;
};

export type GetJpMaintenanceOptions = Pick<
  GameFilesOptions,
  "cacheDir" | "logger"
>;

/** A hex on a mission's map, in cube coordinates (`z` is `-x - y`). */
export type HexCoord = {
  x: number;
  y: number;
};

/** `CampaignUnitExcel.AIMoveType`. */
export type MissionEnemyAi = "None" | "Guard" | "Pursuit";

export type MissionEnemyGrade = "Grade1" | "Grade2" | "Grade3" | "Boss";

/** An enemy on a mission's map (`hexaUnitList`). */
export type MissionMapUnit = HexCoord & {
  /** The map's own id for the unit, which events refer to. */
  entityId: number;
  /** `CampaignUnitExcel.Id` */
  unitId: number;
  ai: MissionEnemyAi;
  /** Tiles the unit moves per enemy phase. */
  moveRange: number;
  grade: MissionEnemyGrade;
  /**
   * The attack types of the enemies the unit's battle spawns (`Explosion`,
   * `Pierce`, ...), the most common first. From the battle's stage file, or the
   * ground's `EnemyBulletType` when the stage names no enemies.
   */
  attackTypes: string[];
  /**
   * The armor types of those enemies (`LightArmor`, `Unarmed`, ...), the most
   * common first. A battle can mix them: 10-2H's first has Light and Special.
   */
  armorTypes: string[];
  /** The unit's model (`SchoolGirl01_Sukeban_SMG`). */
  prefab: string;
};

/** `CampaignStrategyObjectExcel.StrategyObjectType`, the ones mission maps use. */
export type MissionObjectType =
  | "Start"
  | "FixedStart01"
  | "FixedStart02"
  | "FixedStart03"
  | "FixedStart04"
  | "Heal"
  | "StatBuff"
  | "Parcel"
  | "ParcelOneTimePerAccount"
  | "Portal"
  | "PortalOneWayEnterance"
  | "PortalOneWayExit"
  | "Observatory"
  | "Beacon"
  | "BeaconOneTime"
  | "EnemySpawn"
  | "SwitchToggle"
  | "SwitchMovableWhenToggleOff"
  | "SwitchMovableWhenToggleOn";

/** A strategy object on a mission's map (`hexaStrageyList`). */
export type MissionMapObject = HexCoord & {
  entityId: number;
  /** `CampaignStrategyObjectExcel.Id` */
  objectId: number;
  type: MissionObjectType;
  /**
   * Portals with the same id are linked: two-way portals with each other, a one-way
   * entrance with its exit.
   */
  portalId?: number;
  /** Switches toggle the switch tiles with the same id. */
  switchId?: number;
  /** For switches: whether the switch starts toggled on. */
  switchOn?: boolean;
  /** What picking the object up gives (the Pyroxene box of Hard missions). */
  reward?: MissionParcel;
  /** Healing in thousandths of max HP. */
  healValue?: number;
  /** `StrategyObjectBuffDefineExcel` id, for buffs. */
  buffId?: number;
  /** The object goes away once used. */
  disposable: boolean;
};

export type MissionMapCondition =
  | {
      type: "start";
    }
  | ({
      /** A player echelon arrives on the tile. */
      type: "arrive";
    } & HexCoord)
  | {
      /** The given phase of turn `turn` begins. */
      type: "turn";
      turn: number;
      phase: "player" | "enemy";
    }
  | {
      /** All of the given units have been defeated. */
      type: "unitsDead";
      entityIds: number[];
    };

export type MissionMapCommand =
  | {
      type: "spawnUnits";
      entityIds: number[];
    }
  | {
      type: "spawnObjects";
      entityIds: number[];
    }
  | {
      type: "hideObjects";
      entityIds: number[];
    }
  | {
      type: "showTiles";
      tiles: HexCoord[];
    }
  | {
      type: "hideTiles";
      tiles: HexCoord[];
    }
  | ({
      /** Moves a unit to the tile (scripted enemies). */
      type: "moveUnit";
      entityId: number;
    } & HexCoord)
  | {
      /** The commands after this one run `turns` turns later. */
      type: "wait";
      turns: number;
    }
  | {
      type: "endBattle";
      win: boolean;
    };

/** A scripted event: once every condition has held, its commands run. */
export type MissionMapEvent = {
  id: number;
  name: string;
  conditions: MissionMapCondition[];
  commands: MissionMapCommand[];
};

/**
 * A mission's hexamap (`TableBundles/HexaMap.zip`, `strategymap_<id>.json`). Tiles
 * are all listed, including ones events show later; units and objects only appear
 * once an event spawns them (the start event spawns most).
 */
export type MissionMapData = {
  tiles: HexCoord[];
  units: MissionMapUnit[];
  objects: MissionMapObject[];
  events: MissionMapEvent[];
};

export type MissionParcel = {
  /** `Item`, `Equipment` or `Currency` for mission drops. */
  parcelType: ParcelType;
  parcelId: number;
  amount: number;
};

export type MissionRewardTag = "FirstClear" | "Default" | "Rare" | "ThreeStar";

/** A drop (`CampaignStageRewardExcel`). Random drop groups (`GachaGroup`) are left out. */
export type MissionRewardData = MissionParcel & {
  tag: MissionRewardTag;
  /** 0 to 1. */
  probability: number;
};

/** A main story mission (`CampaignStageExcel`). */
export type MissionData = {
  id: number;
  /** The area (chapter) number. */
  chapter: number;
  /** The mission's number within the area and difficulty. */
  stage: number;
  difficulty: MissionDifficulty;
  /** AP to enter. */
  cost: number;
  /** Echelons that can be deployed. */
  echelonCount: number;
  recommendedLevel: number;
  terrain: Terrain;
  /** The map is covered in fog: tiles show as echelons get near. */
  fog: boolean;
  /** The "Clear within N turns" star condition. */
  starTurns: number;
  /** The "Clear within N turns" challenge (`MissionExcel`), when the mission has one. */
  challengeTurns: number | null;
  /** The "Acquire S rank N times" star condition. */
  starSRanks: number;
  rewards: MissionRewardData[];
  map: MissionMapData;
  /** Whether Global's files have the mission. */
  isReleasedGlobal: boolean;
};

/** An item (`ItemExcel`), equipment piece (`EquipmentExcel`) or currency (`CurrencyExcel`). */
export type GameItemData = {
  id: number;
  names: Partial<Record<SkillLocale, string>>;
  /** The icon texture (`Item_Icon_SecretStone_Suzumi`); see `itemIconKey`. */
  iconName: string;
  rarity: ItemRarity;
} & (
  | {
      parcelType: "Item";
      itemCategory: ItemCategory;
    }
  | {
      parcelType: "Equipment";
      equipmentCategory: EquipmentCategory;
      tier: number;
    }
  | {
      parcelType: "Currency";
    }
);

export type ExtractGameItemsOptions = GameFilesOptions;

export type ExtractGameItemsResult = {
  gameVersion: {
    jp: string;
    global: string;
  };
  /** By parcel type and id. */
  items: GameItemData[];
};

/** A cafe furniture piece (`FurnitureExcel`) that students interact with. */
export type FurnitureData = {
  id: number;
  names: Partial<Record<SkillLocale, string>>;
  /** The icon texture (`My_Gamecenter_01_P_Hockey`); see `furnitureIconKey`. */
  iconName: string;
  rarity: ItemRarity;
  category: FurnitureCategory;
  /**
   * The playable students who interact with it, as character ids (`Student.schaleDbId`).
   * Both forms of a dual-form student are listed.
   */
  characterIds: number[];
  isReleasedGlobal: boolean;
};

export type ListFurnitureOptions = GameFilesOptions;

export type ListFurnitureResult = {
  gameVersion: {
    jp: string;
    global: string;
  };
  /** By id. */
  furniture: FurnitureData[];
};

/** A room has many of the first three, and one of each of the others. */
export type CafePieceKind =
  | "furniture"
  | "rug"
  | "wall"
  | "floor"
  | "wallpaper"
  | "background";

export type CafePiece = {
  id: number;
  names: Partial<Record<SkillLocale, string>>;
  kind: CafePieceKind;
  /** `FurnitureExcel.SubCategory` (`Chair`, `Table`, `Prop`, `Trophy`, ...). */
  category: string;
  rarity: ItemRarity;
  /** In cells. A wall piece is `width` wide and `depth` high. */
  width: number;
  depth: number;
  /** How far it stands up from the floor, or out from the wall. */
  height: number;
  comfort: number;
  setId: number | null;
  /** The playable students who interact with it, like `FurnitureData.characterIds`. */
  characterIds: number[];
  isReleasedGlobal: boolean;
  /** Lies on the floor itself (ponds, campfires), so it can't go on a rug. */
  blocksRugs: boolean;
  icon: string | null;
  /**
   * The asset name of its 3D model (`main`), and for wallpapers of the left wall's panel
   * and the corner. Backgrounds have the picture's.
   */
  models: {
    main: string | null;
    left?: string;
    corner?: string;
  };
  /**
   * How far the model stands out from the floor or wall, in eighths of a cell: one base64
   * digit for each quarter of a cell, row by row from the first cell at rotation 0 (on the
   * right wall for wall pieces). Only on furniture and wall pieces.
   */
  relief?: string;
  /** Missing in catalogs from before there were students. */
  interactions?: CafeInteraction[];
  /** The asset name of the model that moves during `interactions`, shown instead of `main`. */
  rig?: string;
};

/** A piece can have several, even for the same student. */
export type CafeInteraction = {
  /** Everyone who has to be there. */
  characterIds: number[];
  /** Those who join in if they're there. */
  optionalIds?: number[];
  /** The asset name of the animations (`CafeInteractionHeader`). */
  asset: string;
};

export type CafeFurnitureSet = {
  id: number;
  names: Partial<Record<SkillLocale, string>>;
  /** Each bonus is added once that many of the set's pieces are placed. */
  bonuses: {
    count: number;
    comfort: number;
  }[];
};

export type CafeSurface = "floor" | "left" | "right";

/**
 * A placed piece. `x` and `y` are the first cell it covers: along the floor's two sides, or
 * along the wall and up. The left wall is at `y` 0 of the floor and the right wall at `x` 0,
 * so both start at the corner. `rotation` is 0, 90, 180 or 270 degrees, and always 0 on walls.
 */
export type CafePlacement = {
  pieceId: number;
  surface: CafeSurface;
  x: number;
  y: number;
  rotation: number;
};

/** One of the game's own layouts (`FurnitureTemplateExcel`). */
export type CafePreset = {
  id: number;
  names: Partial<Record<SkillLocale, string>>;
  image: string | null;
  floor: number | null;
  wallpaper: number | null;
  background: number | null;
  placements: CafePlacement[];
};

/**
 * Everything Cafe Studio shows (`v2/models/cafe/manifest.json`). Assets are files next
 * to it, named after their contents: `{name}.bin` for models, `{name}.webp` for pictures.
 *
 * A model is gzipped: a `uint32` with the byte length of the JSON header
 * (`CafeModelHeader`), the header, and the parts' vertices and triangles.
 */
export type CafeCatalog = {
  version: number;
  gameVersion: GameVersions;
  /** The most comfort a cafe can have, from rank 1 up. */
  comfortLimits: number[];
  pieces: CafePiece[];
  sets: CafeFurnitureSet[];
  presets: CafePreset[];
  /** The models' textures, which only the models themselves refer to. */
  textures: string[];
  totalBytes: number;
};

/**
 * - `opaque`, `cutout` (transparent where the texture is) and `blend`: how it's drawn.
 * - `glow`: adds its light to what's behind it, so black is invisible.
 * - `hole`: opens the floor or wall it lies on, without being drawn itself.
 */
export type CafeModelPartKind = "opaque" | "cutout" | "blend" | "glow" | "hole";

/**
 * A part's buffers follow each other: positions (`uint16` x, y, z within `min` and `size`),
 * uvs (`uint16` u, v within `uvMin` and `uvSize`), normals (`int8` x, y, z, padded to 4 bytes)
 * and triangles (`uint16`, or `uint32` when there are more than 65,535 vertices; padded to 4
 * bytes). Positions and uvs are stored one component after the other, each value as the
 * difference from the one before it, which compresses better.
 */
export type CafeModelPart = {
  kind: CafeModelPartKind;
  /** Only seen through a `hole`. */
  interior?: true;
  doubleSided?: true;
  /** Null for holes and for water, which is one color. */
  texture: string | null;
  /** Multiplies the texture. */
  color: [
    r: number,
    g: number,
    b: number,
    a: number,
  ];
  /** On foam, steam and light, which move and aren't lit. */
  effect?: ModelEffect;
  vertexCount: number;
  indexCount: number;
  uvMin: [
    u: number,
    v: number,
  ];
  uvSize: [
    u: number,
    v: number,
  ];
};

/**
 * How much of an effect there is at a point is its texture's red (or its alpha) times its mask's
 * red. A scrolling `distortion` pushes both around. The parts are of the kind `glow`, which is
 * how they were drawn before they had this.
 */
export type ModelEffect = {
  blending: "mix" | "add" | "multiply";
  opacity: number;
  /** Less than this much of it isn't drawn, which gives it hard edges. */
  cutoff?: number;
  /** The texture has colors and an alpha, instead of only the red. */
  usesAlpha?: true;
  /** Of the texture's coordinates, per second. */
  speed?: EffectVector;
  clamped?: EffectAxes;
  mask?: EffectTexture;
  distortion?: EffectTexture & {
    /** How far the brightest red moves the coordinates. */
    strength: EffectVector;
    movesMask?: true;
  };
};

type EffectVector = [
  u: number,
  v: number,
];

/** Where a texture's edges go on forever, instead of the texture repeating. It doesn't scroll there. */
export type EffectAxes = "u" | "v" | "both";

/** Its coordinates are the part's times `scale`, plus `offset`. */
export type EffectTexture = {
  texture: string;
  scale: EffectVector;
  offset: EffectVector;
  speed?: EffectVector;
  clamped?: EffectAxes;
  /** It isn't in sRGB, like pictures are. */
  isLinear?: true;
};

/**
 * Y is up, and the units are Unity's: a cell is 0.6. The origin is the middle of the cells
 * a piece covers.
 */
export type CafeModelHeader = {
  min: [
    x: number,
    y: number,
    z: number,
  ];
  size: [
    x: number,
    y: number,
    z: number,
  ];
  parts: CafeModelPart[];
};

export type ModelRigNode = {
  /** Made from the node's path, so it's the same in every version of the model. */
  id: number;
  /** An index. Parents come before their children. */
  parent: number | null;
  position: [
    x: number,
    y: number,
    z: number,
  ];
  rotation: [
    x: number,
    y: number,
    z: number,
    w: number,
  ];
  scale: [
    x: number,
    y: number,
    z: number,
  ];
  hidden?: true;
};

/**
 * How a part is lit:
 * - `room`: like the rest of the furniture.
 * - `body` and `face`: in two tones, with an outline.
 * - `features`: the eyes, and the mouth in the texture's bottom left corner.
 * - `brow`: seen through the hair.
 * - `flat`: always the same color.
 */
export type ModelRigShading =
  | "room"
  | "body"
  | "face"
  | "features"
  | "brow"
  | "flat";

/**
 * Its buffers are the ones of a `CafeModelPart`, except that positions are within its own
 * `min` and `size`. Skinned parts have three more: joints (`uint8`, 4 per vertex, indices in
 * `joints`), weights (`uint8`, 4 per vertex) and the joints' inverse bind matrices (`float32`,
 * column by column). `outlined` ones have the outline's width (`uint8` per vertex) after that.
 */
export type ModelRigPart = CafeModelPart & {
  node: number;
  shading: ModelRigShading;
  min: CafeModelHeader["min"];
  size: CafeModelHeader["size"];
  /** The nodes that move a skinned part, instead of `node`. */
  joints?: number[];
  outlined?: true;
  /** Multiplies the texture on the outline. */
  outlineTint?: CafeModelPart["color"];
  layers?: ShadeLayer[];
  mask?: ShadeMask;
  shine?: HairShine;
  glow?: HaloGlow;
};

export type ShadeLayer = {
  /** Multiplies the texture in the shade. */
  tint: LightTint;
  /** From 0 to 1: how much of it is in the shade. */
  threshold: number;
  /** How much the shade creeps in from the edges. */
  edge: number;
};

/** Red is where the shade is more (over 0.5) or less likely, and green the layer, in thirds. */
export type ShadeMask = {
  /** Holds numbers, not colors. */
  texture: string;
  strength: number;
};

/**
 * The bands of light on hair. The picture has the strands' directions in the mesh's space (its
 * blue, green and red are -x, -y and z), and how bright they get in its alpha.
 */
export type HairShine = {
  /** Holds numbers, not colors. */
  texture: string;
  strength: number;
};

/** Light that's added to a halo where its texture is about the color of `near`. */
export type HaloGlow = {
  color: LightTint;
  near: LightTint;
  strictness: number;
};

type LightTint = [
  red: number,
  green: number,
  blue: number,
];

/**
 * An animation has three buffers: the keys' times (`uint16`, in 30ths of a second, each as the
 * difference from the one before it in its track), the `min` and `size` of each position and
 * scale track (6 `float32`), and the keys' values (`uint16`, packed like positions). Rotations
 * are quaternions, from -1 to 1. Values between keys are interpolated.
 *
 * Nodes are the `id`s of `ModelRigNode`s, so animations and models can come from different
 * syncs. A model may not have all of them.
 */
export type ModelAnimation = {
  duration: number;
  tracks: [
    nodeId: number,
    property: "position" | "rotation" | "scale",
    keyCount: number,
  ][];
  /** When nodes are shown and hidden. Until then they're as in the model. */
  shown?: [
    seconds: number,
    nodeId: number,
    shown: boolean,
  ][];
  /** The mouth from a moment on, as `row * 100 + column` of the sheet, or null for the usual. */
  mouths?: [
    seconds: number,
    tile: number | null,
    flipped: boolean,
  ][];
  /** The opacity of the parts in some nodes, instead of their own. */
  fades?: [
    nodeId: number,
    keys: [
      seconds: number,
      opacity: number,
    ][],
  ][];
};

export type StudentFace = {
  mouths: string;
  columns: number;
  rows: number;
  /** How much of the sheet the part's texture coordinates cover. */
  scale: number;
  /** Where the usual mouth is, from the sheet's bottom left. */
  usual: [
    u: number,
    v: number,
  ];
};

export type HaloMotion = {
  /** Its index in `nodes`. It's a child of what it follows, and at rest where it wants to be. */
  node: number;
  /** How much of the way there it moves and turns in every frame of the game. */
  position: number;
  rotation: number;
  /** The limits of its position in what it follows. */
  min: [
    x: number,
    y: number,
    z: number,
  ];
  max: [
    x: number,
    y: number,
    z: number,
  ];
};

/**
 * Bones that swing after the ones that hold them, on top of the animations. Each has a point
 * that's pulled to where the animation has it.
 */
export type SpringChain = {
  /** Downwards, in the game's units per second squared. */
  gravity: number;
  joints: SpringJoint[];
};

/** The first one of a chain only moves with the animation, and turns to its child. */
export type SpringJoint = {
  /** An index in `nodes`, or null for an end that isn't a node. */
  node: number | null;
  /** An index in the chain's joints, which come after their parents. */
  parent: number | null;
  /** Where an end is in its parent. */
  end?: [
    x: number,
    y: number,
    z: number,
  ];
  /** How much of its speed it loses in every frame of the game. */
  damping: number;
  /** How much of the way back it goes in every frame. */
  elasticity: number;
  /** From 0 to 1: how little it can bend. */
  stiffness: number;
  /** How much of the model's own movement it goes along with. */
  inertia: number;
};

/** Files are packed like `CafeModelHeader`'s, with the parts' buffers one after another. */
export type ModelRigHeader = {
  nodes: ModelRigNode[];
  parts: ModelRigPart[];
  springs?: SpringChain[];
  student?: {
    /** Its index in `nodes`. */
    head: number;
    haloMotion: HaloMotion | null;
    /** Of the walk in the cafe, in the game's units per second. */
    speed: number;
    face: StudentFace | null;
  };
};

/** Animations that play together, over and over. They're all relative to the piece's origin. */
export type CafeInteractionHeader = {
  duration: number;
  /** In the order of their buffers. `characterId` is null for the piece's own. */
  actors: {
    characterId: number | null;
    animation: ModelAnimation;
  }[];
};

export type ListCafeOptions = GameFilesOptions;

/** The part of `CafeCatalog` that's in the game's tables. */
export type ListCafeResult = Pick<
  CafeCatalog,
  "gameVersion" | "comfortLimits" | "sets"
> & {
  pieces: Omit<
    CafePiece,
    "icon" | "models" | "relief" | "interactions" | "rig"
  >[];
  presets: Omit<CafePreset, "image">[];
};

export type ExtractCafeOptions = GameFilesOptions & {
  /** Files are written to `<outDir>/<CDN key>`. */
  outDir: string;
};

type ExtractModelsResult<Catalog extends CafeCatalog | StudentModelCatalog> = {
  gameVersion: Catalog["gameVersion"];
  catalog: Catalog;
  files: ExtractedImage[];
  /** Lists the files, so it's uploaded after them. */
  manifest: ExtractedImage;
  warnings: string[];
};

export type ExtractCafeResult = ExtractModelsResult<CafeCatalog>;

export type CommonStudentAnimation =
  | "Cafe_Idle"
  | "Cafe_Walk"
  | "Cafe_Reaction"
  | "Formation_Pickup";

export type StudentModel = {
  /** Of the form that has the model, for students with two. */
  characterId: number;
  /** The asset name of the model (`ModelRigHeader`). */
  model: string;
  /** The asset names (`StudentAnimationHeader`) by the game's, like `Victory_Start`. */
  animations: Record<CommonStudentAnimation, string> &
    Partial<Record<string, string>>;
};

/** `v2/models/students/manifest.json`, whose assets are like `CafeCatalog`'s. */
export type StudentModelCatalog = {
  version: number;
  /** JP's. */
  gameVersion: string;
  students: StudentModel[];
  /** The models' textures, which only the models themselves refer to. */
  textures: string[];
  totalBytes: number;
};

export type StudentAnimationHeader = ModelAnimation & {
  /** Missing when the game plays it once. */
  loops?: true;
};

export type ListStudentModelsOptions = GameFilesOptions;

export type ListStudentModelsResult = {
  gameVersion: string;
  studentIds: number[];
};

export type ExtractStudentModelsOptions = ExtractCafeOptions;

export type ExtractStudentModelsResult =
  ExtractModelsResult<StudentModelCatalog>;

export type ExtractMissionsOptions = GameFilesOptions;

export type ExtractMissionsResult = {
  gameVersion: GameVersions;
  /** By area, difficulty and number. */
  missions: MissionData[];
  /** The items and equipment the missions drop. */
  items: GameItemData[];
  warnings: string[];
};

export type DataSyncModule = {
  listNewStudents(
    options: ListNewStudentsOptions,
  ): Promise<ListNewStudentsResult>;

  /** Every student, with what both servers know about them. */
  listStudents(options: ListStudentsOptions): Promise<ListStudentsResult>;

  /** JP's released gifts, with their texts from both servers. */
  listGifts(options: ListGiftsOptions): Promise<ListGiftsResult>;

  /** JP's released gifts and their tags. */
  listFavorItems(options: ListFavorItemsOptions): Promise<ListFavorItemsResult>;

  extractImageAssets(
    options: ExtractImageAssetsOptions,
  ): Promise<ExtractImageAssetsResult>;

  /** Whose images changed since they were published, without extracting them. */
  checkImageAssets(
    options: CheckImageAssetsOptions,
  ): Promise<CheckImageAssetsResult>;

  /** Which audio changed since it was published, without downloading it. */
  checkAudioAssets(
    options: CheckAudioAssetsOptions,
  ): Promise<CheckAudioAssetsResult>;

  /** Students' voice lines (JP and KR) with their transcripts, and the BGM. */
  extractAudioAssets(
    options: ExtractAudioAssetsOptions,
  ): Promise<ExtractAudioAssetsResult>;

  extractStudentSkills(
    options: ExtractStudentSkillsOptions,
  ): Promise<ExtractStudentSkillsResult>;

  /** The students' relationship story episodes, with their titles and unlocks. */
  extractBondStories(
    options: ExtractBondStoriesOptions,
  ): Promise<ExtractBondStoriesResult>;

  extractEngrave(options: ExtractEngraveOptions): Promise<ExtractEngraveResult>;

  extractStories(options: ExtractStoriesOptions): Promise<ExtractStoriesResult>;

  extractUpcomingContent(
    options: ExtractUpcomingContentOptions,
  ): Promise<ExtractUpcomingContentResult>;

  /** The main story missions, with their drops and hexamaps. */
  extractMissions(
    options: ExtractMissionsOptions,
  ): Promise<ExtractMissionsResult>;

  /** Every item, equipment piece and currency, on JP or Global. */
  extractGameItems(
    options: ExtractGameItemsOptions,
  ): Promise<ExtractGameItemsResult>;

  /** The furniture students interact with in the cafe, and who interacts with it. */
  listFurniture(options: ListFurnitureOptions): Promise<ListFurnitureResult>;

  /** `extractCafe`'s catalog without the models, to look for changes. */
  listCafe(options: ListCafeOptions): Promise<ListCafeResult>;

  /** Cafe Studio's catalog and 3D models. */
  extractCafe(options: ExtractCafeOptions): Promise<ExtractCafeResult>;

  /** Which students `extractStudentModels` would have, from the tables alone. */
  listStudentModels(
    options: ListStudentModelsOptions,
  ): Promise<ListStudentModelsResult>;

  extractStudentModels(
    options: ExtractStudentModelsOptions,
  ): Promise<ExtractStudentModelsResult>;

  /** The JP maintenance window the game announces, or `null` when there is none. */
  getJpMaintenance(
    options: GetJpMaintenanceOptions,
  ): Promise<JpMaintenance | null>;
};

export type {
  NameOverride,
  NameOverrides,
  StudentLocale,
} from "../../trigger/lib/common";
