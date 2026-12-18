import {
  type Bone,
  type Slot,
  type Spine,
  Vector2,
} from "@esotericsoftware/spine-pixi-v7";
import * as PIXI from "pixi.js-v7";

import type {
  MemorialLobbyClip,
  MemorialLobbyPoint,
  MemorialLobbyScene,
  MemorialLobbySkeleton,
  MemorialLobbyTouchArea,
  MemorialLobbyTransform,
} from "@/lib/game-data/contract";
import {
  animationKind,
  firstAnimation,
  hasAnimation,
  idleAnimation,
  introAnimation,
  REPEAT_ANIMATION_RE,
  restingAnimation,
  SCENARIO,
  SUBTITLE_FADE,
  touchAnimationNames,
  touchVariants,
} from "@/lib/memorial-lobby/animations";
import { MemorialLobbyEffectPlayer } from "@/lib/memorial-lobby/effects";
import {
  measureFrame,
  SCENE_ASPECT,
  widenFrame,
} from "@/lib/memorial-lobby/framing";
import {
  LinearFrame,
  storeTexturesAsSrgb,
} from "@/lib/memorial-lobby/linear-color";
import {
  centroid,
  findCheekDragBones,
  findFingerSlots,
  findHandFollowBone,
  offsetBone,
} from "@/lib/memorial-lobby/rig";
import {
  drawInLayers,
  LAYER_Z,
  loadSkeleton,
  MIX_DURATION,
  maskLightOverlays,
} from "@/lib/memorial-lobby/skeleton";
import type { ResolvedMemorialLobbyVersion } from "@/lib/student-spine";

const TALK_ANIMATION_RE = /^Talk_(\d+)$/;

// The Spine event that names the voice line to play.
const VOICE_EVENT = "Talk";

// Seconds before each talk of the full scenario, and after the last one in a
// video. The game only plays talks when tapped, so its files don't say.
const SCENARIO_PAUSE = 2;

// How much sooner (in seconds) a looping talk starts over than its animation,
// so a line right at the animation's start isn't silenced with the old ones.
const TALK_LOOP_LEAD = 0.001;

// Track 0 has the intro and idle loop. Right above it are the lobby's repeat
// loops (`Cloud_00_R`, `Snow_00_R`, `Idle_01_R`, ...), which the game plays
// alongside the idle: scenery, weather, extra sway. Interactions (Talk) and
// touch expressions (look/pat/cheek/hand) go above those.
const REPEAT_FIRST_TRACK = 1;
const INTERACTION_BODY_TRACK = 20;
const INTERACTION_MOUTH_TRACK = 21;
const TOUCH_MOUTH_TRACK = 22;
const TOUCH_BODY_TRACK = 23;

// Touches normally use the touch areas from the lobby's scene data (exported
// from the game's Unity prefab). The zones below are the fallback for lobbies
// without them, guessed from the skeleton.
//
// The fallback headpat zone is a circle around the top of the head, derived
// from the head bones: `Touch_Point` sits along the head bone towards the
// crown, and its distance from the head pivot scales with how big the head is
// on screen.
const PAT_ZONE_CENTER = 1.7;
const PAT_ZONE_RADIUS = 1.7;

// Lobbies with a cheek pinch or poke get a zone over the lower face, in the
// same head-relative units: centered just below eye level (where the blush art
// sits in these lobbies), covering both cheeks and the mouth.
const CHEEK_ZONE_CENTER = -0.35;
const CHEEK_ZONE_RADIUS = 0.85;

// Lobbies with a hand-follow interaction get a zone around the hand, and
// dragging moves the hand towards the pointer, up to this far (both in
// head-relative units).
const HAND_ZONE_RADIUS = 1.3;
const HAND_MAX_OFFSET = 1;

// When the interaction is triggered by a finger (P.Koyuki points at the
// viewer), the zone sits on the finger art and is smaller.
const FINGER_ZONE_RADIUS = 0.8;

// How far a cheek can be stretched while pinching, in head-relative units.
// Movement along the cheek is damped by this factor.
const CHEEK_MAX_STRETCH = 0.35;
const CHEEK_SIDEWAYS_STRETCH = 0.5;

// How far the `Touch_Eye` target may move away from the head, and how far the
// cursor has to be for it to reach that limit, as fractions of the frame
// width. The eyes and head only follow the target by a fraction (via the
// skeleton's transform constraints), so this is larger than the visible
// motion.
const LOOK_MAX_OFFSET = 0.06;
const LOOK_SATURATION_DISTANCE = 0.35;

// How quickly the gaze catches up with the cursor (per second).
const LOOK_RESPONSIVENESS = 10;

/** Colors of the debug touch zone overlay. */
const ZONE_COLORS: Record<ZoneMode, number> = {
  pat: 0xff0080,
  cheek: 0xff9900,
  hand: 0x00d0ff,
};

const ANIMATION_KIND_ORDER: MemorialLobbyAnimationKind[] = [
  "intro",
  "idle",
  "talk",
  "other",
];

// Areas checked first win: small spots on the face and hands before the head,
// and the head before the look area (which covers the whole screen).
const TOUCH_AREA_PRIORITY: MemorialLobbyTouchArea["kind"][] = [
  "pinch",
  "poke",
  "hand",
  "pat",
  "other",
  "look",
];

export type TouchMode = "look" | "pat" | "cheek" | "hand";

type ZoneMode = Exclude<TouchMode, "look">;

export type MemorialLobbyAnimationKind = "intro" | "idle" | "talk" | "other";

/** An animation of the main skeleton that can be played on its own. */
export type MemorialLobbyAnimation = {
  /** Animation name, without the `_A` / `_M` suffix for body and mouth pairs. */
  id: string;
  kind: MemorialLobbyAnimationKind;
  /** The skeleton's animations it plays, the body (`_A`) first. */
  parts: string[];
};

export type MemorialLobbyTalkTiming = {
  group: number;
  subtitles: number[];
};

export type MemorialLobbySize = {
  width: number;
  height: number;
};

export type MemorialLobbyPlaybackLength = {
  intro: number;
  loop: number;
};

export type MemorialLobbySubtitle = {
  play: number;
  talk: number;
  index: number;
};

export type MemorialLobbyEvents = {
  voiceLine?: (name: string) => void;
  silence?: () => void;
  talk?: (group: number) => void;
  subtitle?: (subtitle: MemorialLobbySubtitle | null) => void;
};

type MemorialLobbyRendererOptions = {
  manual?: boolean;
  events?: MemorialLobbyEvents;
  aspect?: number;
};

type LobbyTalk = MemorialLobbyTalkTiming & {
  animation: MemorialLobbyAnimation;
};

type PlayingTalk = MemorialLobbyTalkTiming & {
  startedAt: number;
  length: number;
  loops: boolean;
};

/**
 * The head's pivot, the unit vector towards the crown and the distance to it,
 * which the fallback touch zones are measured in.
 */
type HeadFrame = {
  x: number;
  y: number;
  ux: number;
  uy: number;
  size: number;
};

/** A fallback touch zone: a circle in skeleton space. */
type TouchZone = MemorialLobbyPoint & {
  mode: ZoneMode;
  radius: number;
};

/** A bone dragged by a touch area, easing towards its target. */
type DraggedBone = {
  area: MemorialLobbyTouchArea;
  bone: Bone;
  position: MemorialLobbyPoint;
  saved: MemorialLobbyPoint | null;
};

type LobbySkeleton = {
  spine: Spine;
  name: string;
  active: boolean;
  /** Where the skeleton sits (in the scene's space) and whether it shows before the intro. */
  initial: {
    x: number;
    y: number;
    /** Radians. */
    rotation: number;
    scaleX: number;
    scaleY: number;
    visible: boolean;
  };
};

type RandomIdle = MemorialLobbyClip["random"];

/** What pressing a touch area does, for the viewer's cursor and the overlay. */
function touchAreaMode(area: MemorialLobbyTouchArea): TouchMode | null {
  switch (area.kind) {
    case "pat":
      return "pat";
    case "pinch":
    case "poke":
      return "cheek";
    case "hand":
      return "hand";
    case "look":
    case "other":
      return "look";
    default:
      return null;
  }
}

/** Moves a skeleton to a transform in Spine coordinates (y up, the scene's y down). */
function placeSkeleton(spine: Spine, transform: MemorialLobbyTransform) {
  spine.position.set(transform.x, -transform.y);
  spine.rotation = (-transform.rotation * Math.PI) / 180;
  spine.scale.set(transform.scaleX, transform.scaleY);
}

/** Converts a point from the manifest (Spine coordinates, y up) to the scene's. */
function fromSpine(p: MemorialLobbyPoint) {
  return {
    x: p.x,
    y: -p.y,
  };
}

function isInPolygon(x: number, y: number, polygon: MemorialLobbyPoint[]) {
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];

    if (
      a.y > y !== b.y > y &&
      x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
    ) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Where a skeleton is drawn: in the scene's draw order when the lobby has
 * scene data, otherwise background skeletons go behind the character.
 */
function skeletonOrder(skeleton: MemorialLobbySkeleton) {
  return skeleton.order ?? (skeleton.role === "background" ? 0 : 1);
}

function talkGroup({ id }: MemorialLobbyAnimation) {
  const match = TALK_ANIMATION_RE.exec(id);

  return match ? Number(match[1]) : null;
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/** Seconds until a random idle clip first plays. */
function firstRandomIdleDelay(random: RandomIdle) {
  if (!random) {
    return 0;
  }

  // A first delay of 0 means none of its own: the usual random delay.
  if (random.firstDelay > 0) {
    return random.firstDelay;
  }

  return randomBetween(random.minDelay, random.maxDelay);
}

/** The bone closest to a point, in skeleton space. */
function nearestBone(bones: Bone[], point: MemorialLobbyPoint) {
  return bones.reduce<Bone | null>(
    (best, b) =>
      !best ||
      Math.hypot(b.worldX - point.x, b.worldY - point.y) <
        Math.hypot(best.worldX - point.x, best.worldY - point.y)
        ? b
        : best,
    null,
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, Math.min(min, max)), Math.max(min, max));
}

function maxRenderSize(gl: WebGLRenderingContext) {
  const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;

  return Math.min(
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
    viewport[0],
    viewport[1],
  );
}

function pointAlongHead(head: HeadFrame, distance: number) {
  return {
    x: head.x + head.ux * distance * head.size,
    y: head.y + head.uy * distance * head.size,
  };
}

export class MemorialLobbyRenderer {
  private app: PIXI.Application;

  private scene = new PIXI.Container();

  /** The skeletons' textures, which nothing else frees. */
  private textures: PIXI.BaseTexture[] = [];

  private destroyed = false;

  /** Blends in linear light, as the game does (WebGL 2 only). */
  private linearFrame: LinearFrame | null = null;
  private main?: Spine;
  private frame: PIXI.Rectangle | null = null;

  private lookBone: Bone | null = null;
  private lookOrigin: Bone | null = null;
  private touchPointBone: Bone | null = null;

  private lookTarget: MemorialLobbyPoint | null = null;

  private touchMode: TouchMode | null = null;

  private lookOffset = {
    x: 0,
    y: 0,
  };

  private lookApplied = {
    x: 0,
    y: 0,
  };

  private lastLookUpdate = 0;

  /** `Pinch` or `Touch` (poke), for lobbies with a cheek interaction. */
  private cheekPrefix: string | null = null;

  /** The bone a hand-follow interaction drags, for lobbies that have one. */
  private handBone: Bone | null = null;

  /** Finger art marking where the hand interaction is triggered, if any. */
  private handSpotSlots: Slot[] = [];

  /** The bone a cheek pinch stretches, for lobbies whose rig supports it. */
  private cheekDragBones: Bone[] = [];

  /** The variant of the touch animation being played (`"2"` for `Pat2_01`). */
  private touchVariant = "";

  // The bone being dragged by the current (or last) touch, where it was when
  // pressed, and how far to let it go.
  private dragBone: Bone | null = null;

  private dragRest: MemorialLobbyPoint | null = null;

  private dragLimit = 0;

  /** For cheek stretches: the unit vector pointing away from the face. */
  private dragOutward: MemorialLobbyPoint | null = null;

  private dragOffset = {
    x: 0,
    y: 0,
  };

  private dragApplied = {
    x: 0,
    y: 0,
  };

  private spines: LobbySkeleton[] = [];

  private timelineSkeletons = new Set<string>();

  /** The animation played on its own instead of the lobby sequence. */
  private selected: MemorialLobbyAnimation | null = null;

  /**
   * Lobbies exported with their Unity prefab come with scene data: the intro
   * timeline, the game's clip system and its touch areas.
   */
  private sceneData: MemorialLobbyScene | null = null;

  private effects: MemorialLobbyEffectPlayer | null = null;

  /** Seconds since the lobby started. */
  private time = 0;
  private timelineStarted = new Set<number>();
  private timelineEnded = new Set<number>();

  /** When the idle loop began; touches are accepted from then on. */
  private idleStartedAt: number | null = null;
  private sceneryLoopsStarted = false;

  /** Touches are ignored until then (clips that block interaction). */
  private blockedUntil = 0;

  /** When each random idle clip (blinks, `Idle_01_R`) plays next. */
  private randomIdleAt = new Map<number, number>();

  /** Tracks that touch and talk reactions play on. */
  private reactionTracks = new Set<number>([
    INTERACTION_BODY_TRACK,
    INTERACTION_MOUTH_TRACK,
    TOUCH_MOUTH_TRACK,
    TOUCH_BODY_TRACK,
  ]);

  private events: MemorialLobbyEvents;

  private aspect: number;

  private talks: LobbyTalk[] = [];
  private talk: PlayingTalk | null = null;
  private talkPlays = 0;
  private nextTalk = 0;
  private shownSubtitle: MemorialLobbySubtitle | null = null;

  private scenario = false;
  private scenarioNextAt: number | null = null;

  private activeArea: MemorialLobbyTouchArea | null = null;
  private activeAreaSince = 0;
  private activeAreaTriggered = false;
  private draggedBones = new Map<Bone, DraggedBone>();

  /** Debug overlay of the touch zones (`setShowZones`). */
  private zoneOverlay: PIXI.Graphics | null = null;

  /**
   * With `manual`, the lobby only advances through `renderFrame`, and draws
   * at exactly `width` x `height` pixels over black, as video frames.
   */
  constructor(
    canvas: HTMLCanvasElement,
    width: number,
    height: number,
    {
      manual = false,
      events = {},
      aspect = SCENE_ASPECT,
    }: MemorialLobbyRendererOptions = {},
  ) {
    this.events = events;
    this.aspect = aspect;

    this.app = new PIXI.Application({
      view: canvas,
      width,
      height,
      backgroundAlpha: manual ? 1 : 0,
      backgroundColor: 0x000000,
      antialias: true,
      autoDensity: !manual,
      autoStart: !manual,
      // Video frames are read from the canvas after it's drawn.
      preserveDrawingBuffer: manual,
      resolution: manual ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    });

    const renderer = this.app.renderer as PIXI.Renderer;

    if (renderer.context.webGLVersion === 2) {
      storeTexturesAsSrgb(renderer);
      this.linearFrame = new LinearFrame(renderer);

      // Draw frames through the linear target instead of the stage.
      this.app.ticker.remove(this.app.render, this.app);
      this.app.ticker.add(this.render, this, PIXI.UPDATE_PRIORITY.LOW);
    } else {
      this.app.stage.addChild(this.scene);
    }
  }

  private render() {
    if (this.linearFrame) {
      this.linearFrame.render(this.scene);
    } else {
      this.app.renderer.render(this.app.stage);
    }
  }

  async load(lobby: ResolvedMemorialLobbyVersion) {
    const ordered = [
      ...lobby.skeletons,
    ].sort((a, b) => skeletonOrder(a) - skeletonOrder(b));

    const scene = lobby.scene;

    const [spines, effects] = await Promise.all([
      Promise.all(
        ordered.map((skeleton) =>
          loadSkeleton(skeleton, !!this.linearFrame, this.textures),
        ),
      ),
      scene && lobby.effectsUrl
        ? MemorialLobbyEffectPlayer.load(
            lobby.effectsUrl,
            lobby.fileBaseUrl,
            scene.camera.height,
          ).catch(() => null)
        : null,
    ]);

    // Another lobby or version was picked while this one loaded.
    if (this.destroyed) {
      for (const spine of spines) {
        spine.destroy();
      }

      effects?.destroy();
      this.destroyTextures();

      return;
    }

    this.scene.removeChildren().forEach((child) => {
      child.destroy();
    });

    this.effects?.destroy();
    this.effects = effects;
    this.effects?.setLinearOutput(!!this.linearFrame);
    this.sceneData = scene ?? null;
    this.collectReactionTracks();
    this.spines = [];

    const drawn: {
      order: number;
      display: PIXI.DisplayObject;
    }[] = [];

    this.timelineSkeletons = new Set(
      this.sceneData?.timeline?.clips.map((clip) => clip.skeleton),
    );

    spines.forEach((spine, idx) => {
      const skeleton = ordered[idx];

      if (skeleton.role === "main") {
        this.main = spine;
      }

      // Scene skeletons sit where the prefab puts them, relative to the main
      // one.
      if (skeleton.transform) {
        placeSkeleton(spine, skeleton.transform);
      }

      spine.visible = skeleton.active ?? true;

      spine.state.addListener({
        event: (_, event) => {
          if (event.data.name === VOICE_EVENT && event.stringValue) {
            this.events.voiceLine?.(event.stringValue.toLowerCase());
          }
        },
      });

      drawn.push({
        order: skeleton.order ?? idx,
        display: spine,
      });

      if (skeleton.layers && skeleton.pageQueues) {
        drawInLayers(spine, skeleton.pageQueues, skeleton.layers);
      }

      maskLightOverlays(spine);

      this.spines.push({
        spine,
        name: skeleton.name,
        active: skeleton.active ?? true,
        initial: {
          x: spine.position.x,
          y: spine.position.y,
          rotation: spine.rotation,
          scaleX: spine.scale.x,
          scaleY: spine.scale.y,
          visible: spine.visible,
        },
      });
    });

    this.main ??= spines.at(-1);

    // Effects go between the skeletons, where the prefab's draw order puts
    // them, or inside a skeleton drawn in layers when they fall between them.
    for (const { index, order, display } of effects?.displays ?? []) {
      const host = ordered.findIndex(
        (s) =>
          s.layers &&
          s.layers.length > 1 &&
          s.layers[0].order < order &&
          order < (s.layers.at(-1)?.order ?? 0),
      );

      const layers = ordered[host]?.layers;

      if (layers) {
        const layer = layers.filter((l) => l.order < order).length;
        display.zIndex = layer * LAYER_Z - LAYER_Z / 2 + order;
        spines[host].addChild(display);
        effects?.setParent(index, spines[host]);
      } else {
        drawn.push({
          order,
          display,
        });
      }
    }

    for (const { display } of drawn.sort((a, b) => a.order - b.order)) {
      this.scene.addChild(display);
    }

    this.startSequence();

    if (this.main) {
      this.setupLook(this.main);
    }

    const camera = this.sceneData?.camera;

    if (camera) {
      this.frame = new PIXI.Rectangle(
        camera.x,
        -(camera.y + camera.height),
        camera.width,
        camera.height,
      );
    } else if (this.main) {
      this.frame = measureFrame(
        this.main,
        spines.filter((_, idx) => ordered[idx].role === "background"),
      );
    }

    this.fit();

    this.app.ticker.add(this.tick);
  }

  private readonly tick = () => {
    // Real time (pixi caps `deltaMS` at 100 ms, which slows everything down
    // on slow frames), but not a jump after the tab was in the background.
    this.step(Math.min(this.app.ticker.elapsedMS / 1000, 0.25));
  };

  /**
   * Advances the lobby by `dt` seconds and draws it, for renderers created
   * with `manual` (video recording), which don't run on their own.
   */
  renderFrame(dt: number) {
    this.step(dt);
    this.render();
  }

  private step(dt: number) {
    this.time += dt;

    this.updateTimeline();
    this.updateRandomIdle();
    this.updateTouchTrigger();
    this.updateTalk();

    for (const { spine } of this.spines) {
      spine.update(dt);
    }

    // After the skeletons, so effects follow their bones' current pose.
    this.effects?.update(dt, (name) => {
      const spine = this.spineNamed(name);

      return spine
        ? {
            spine,
            display: spine,
          }
        : null;
    });
  }

  private spineNamed(name: string) {
    return this.spines.find((s) => s.name === name)?.spine ?? null;
  }

  /**
   * Plays the intro timeline: starts and ends each clip on its skeleton and
   * shows or hides skeletons as it goes. The idle clip it ends on keeps
   * playing afterwards.
   */
  private updateTimeline() {
    const timeline = this.sceneData?.timeline;

    if (!timeline || this.selected) {
      return;
    }

    // Starts first: a clip that ends as the next begins hands its track
    // straight over instead of mixing out to the setup pose.
    timeline.clips.forEach((clip, idx) => {
      if (this.timelineStarted.has(idx) || this.time < clip.start) {
        return;
      }

      this.timelineStarted.add(idx);

      const spine = this.spineNamed(clip.skeleton);
      const animation = spine?.skeleton.data.findAnimation(clip.animation);

      if (!spine || !animation) {
        return;
      }

      const entry = spine.state.setAnimationWith(
        clip.track,
        animation,
        clip.loop,
      );

      entry.mixDuration = clip.mixDuration;
      entry.trackTime = clip.clipIn;

      if (clip.holdAfterEnd && spine === this.main) {
        this.startIdle();
      }
    });

    timeline.clips.forEach((clip, idx) => {
      if (
        clip.holdAfterEnd ||
        this.timelineEnded.has(idx) ||
        !this.timelineStarted.has(idx) ||
        this.time < clip.start + clip.duration
      ) {
        return;
      }

      this.timelineEnded.add(idx);

      const spine = this.spineNamed(clip.skeleton);

      if (
        spine?.state.getCurrent(clip.track)?.animation?.name === clip.animation
      ) {
        spine.state.setEmptyAnimation(clip.track, MIX_DURATION / 2);
      }
    });

    for (const { skeleton, keys } of timeline.activations) {
      const entry = this.spines.find((s) => s.name === skeleton);

      if (!entry) {
        continue;
      }

      let active = entry.active;

      for (const key of keys) {
        if (key.time <= this.time) {
          active = key.active;
        }
      }

      entry.spine.visible = active;
    }

    this.effects?.syncTimeline(this.time);

    for (const { skeleton, keys } of timeline.transforms ?? []) {
      const spine = this.spineNamed(skeleton);
      const key = keys.filter((k) => k.time <= this.time).at(-1);

      if (spine && key) {
        placeSkeleton(spine, key);
      }
    }

    // Lobbies whose timeline doesn't end on an idle clip still get one.
    if (this.idleStartedAt === null && this.time >= timeline.duration) {
      const main = this.main;
      const idle = main && idleAnimation(main.skeleton.data);

      if (main && idle && !main.state.getCurrent(0)?.loop) {
        main.state.setAnimationWith(0, idle, true);
      }

      this.startIdle();
    }
  }

  /**
   * The idle loop began: start the clips the game plays along with it
   * (scenery loops like `Cloud_00_R`) and schedule the random ones (blinks,
   * `Idle_01_R`). Without scene data, every `_R` loop plays along instead.
   */
  private startIdle() {
    if (this.idleStartedAt !== null) {
      return;
    }

    this.idleStartedAt = this.time;

    const controller = this.sceneData?.controller;
    const main = this.main;

    if (!main) {
      return;
    }

    if (!controller) {
      main.skeleton.data.animations
        .filter((a) => REPEAT_ANIMATION_RE.test(a.name))
        .forEach((animation, idx) => {
          main.state.setAnimationWith(
            REPEAT_FIRST_TRACK + idx,
            animation,
            true,
          );
        });

      return;
    }

    this.startSceneryLoops();

    for (const idx of controller.randomIdle) {
      const first = firstRandomIdleDelay(controller.clips[idx].random);

      this.randomIdleAt.set(idx, this.time + first);
    }
  }

  /**
   * The loops the game plays along with the idle (scenery such as
   * `Snow_00_R`, `Smok_00_R`). The game's clip system starts them as soon as
   * the lobby opens, under the intro, which only drives track 0.
   */
  private startSceneryLoops() {
    const controller = this.sceneData?.controller;

    if (!controller || this.sceneryLoopsStarted) {
      return;
    }

    this.sceneryLoopsStarted = true;

    for (const idx of controller.idle) {
      for (const sync of controller.clips[idx].sync) {
        this.playClip(sync);
      }
    }
  }

  private updateRandomIdle() {
    const controller = this.sceneData?.controller;

    if (!controller) {
      return;
    }

    for (const [idx, at] of this.randomIdleAt) {
      if (this.time < at) {
        continue;
      }

      const clip = controller.clips[idx];

      // Clips that block touches (a yawn) don't start in the middle of an
      // interaction; they wait until it and its reaction are over. The full
      // scenario's talks would wait for them in turn, and outlast its length.
      if (
        clip.blocksTouch &&
        (this.interacting ||
          (this.scenario && this.nextTalk < this.talks.length))
      ) {
        this.randomIdleAt.set(idx, this.time + 1);
        continue;
      }

      const random = clip.random;

      const extra = random
        ? random.minExtraLoops +
          Math.floor(
            Math.random() * (random.maxExtraLoops - random.minExtraLoops + 1),
          )
        : 0;

      const duration = this.playClip(idx, extra, true);

      if (clip.blocksTouch) {
        this.blockedUntil = Math.max(this.blockedUntil, this.time + duration);
      }

      const delay = random
        ? randomBetween(random.minDelay, random.maxDelay)
        : 10;

      this.randomIdleAt.set(idx, this.time + duration + delay);
    }
  }

  /**
   * Plays a clip of the game's clip system on the main skeleton, followed by
   * the clip it chains into (or an exit mix when it doesn't loop), along with
   * the clips it syncs. Returns how long the clip plays, in seconds.
   */
  private playClip(idx: number, extraLoops = 0, once = false): number {
    const controller = this.sceneData?.controller;
    const spine = this.main;
    const clip = controller?.clips[idx];

    const animation =
      clip && spine?.skeleton.data.findAnimation(clip.animation);

    if (!controller || !spine || !clip || !animation) {
      return 0;
    }

    // Random clips play once (plus their extra loops) even when flagged to
    // loop (S.Ibuki's yawn), then return to the idle.
    const loop = clip.loop && !once;
    const { state } = spine;

    // With nothing on the track, Spine would snap straight to the pose;
    // crossfade in from the setup pose instead.
    const playing = state.getCurrent(clip.track) !== null;

    if (!playing) {
      state.setEmptyAnimation(clip.track, 0);
    }

    let entry = playing
      ? state.setAnimationWith(clip.track, animation, loop)
      : state.addAnimationWith(clip.track, animation, loop, 0);

    entry.mixDuration = clip.introMix ?? MIX_DURATION;

    for (let i = 0; i < extraLoops; i++) {
      entry = state.addAnimationWith(clip.track, animation, false, 0);
    }

    const next = clip.next === null ? null : controller.clips[clip.next];

    const nextAnimation =
      next && spine.skeleton.data.findAnimation(next.animation);

    if (next && nextAnimation) {
      const nextEntry = state.addAnimationWith(
        next.track,
        nextAnimation,
        next.loop,
        0,
      );

      nextEntry.mixDuration = next.introMix ?? 0;
    } else if (!loop && clip.track !== 0) {
      state.addEmptyAnimation(clip.track, clip.outroMix ?? MIX_DURATION, 0);
    }

    for (const sync of clip.sync) {
      this.playClip(sync);
    }

    return animation.duration * (1 + extraLoops);
  }

  /**
   * Plays the intro (if any), then the idle loop, starting the repeat loops
   * along with the idle: they pick up where the intro leaves the scenery.
   * Background skeletons get the same treatment; some have an intro of their
   * own, timed with the main one (Akari).
   */
  private start(spine: Spine, { withIntro = true } = {}) {
    const { state } = spine;
    const { data } = spine.skeleton;

    const intro = withIntro ? introAnimation(data) : null;
    const idle = restingAnimation(data);

    const repeats = data.animations.filter((a) =>
      REPEAT_ANIMATION_RE.test(a.name),
    );

    // The main skeleton's idle extras come from the clip system when there is
    // one (see `startIdle`).
    const startRepeats =
      spine === this.main
        ? () => this.startIdle()
        : () => {
            repeats.forEach((animation, idx) => {
              state.setAnimationWith(REPEAT_FIRST_TRACK + idx, animation, true);
            });
          };

    if (intro) {
      state.setAnimationWith(0, intro, false);

      if (idle) {
        const entry = state.addAnimationWith(0, idle, true, 0);

        entry.listener = {
          start: startRepeats,
        };
      }
    } else {
      if (idle) {
        state.setAnimationWith(0, idle, true);
      }

      startRepeats();
    }
  }

  /**
   * Starts the lobby as the game opens it: the intro timeline (or each
   * skeleton's intro), then the idle loop.
   */
  private startSequence() {
    this.effects?.start();

    // Scenery loops run under the intro, as in the game.
    if (this.sceneData?.timeline) {
      this.startSceneryLoops();
    }

    // Skeletons the intro timeline doesn't drive start on their own.
    for (const { spine, name } of this.spines) {
      if (!this.timelineSkeletons.has(name)) {
        this.start(spine);
      }
    }
  }

  /**
   * The main skeleton's animations, for playing one on its own. Body and
   * mouth pairs (`Talk_01_A`, `Talk_01_M`) are one entry, as they play
   * together.
   */
  get animations(): MemorialLobbyAnimation[] {
    if (!this.main) {
      return [];
    }

    const parts = new Map<string, string[]>();

    for (const { name } of this.main.skeleton.data.animations) {
      if (name === "Dummy") {
        continue;
      }

      const id = name.replace(/_[AM]$/, "");
      const list = parts.get(id) ?? [];

      // The body goes first: it plays on the lower track.
      if (name.endsWith("_A")) {
        list.unshift(name);
      } else {
        list.push(name);
      }

      parts.set(id, list);
    }

    return [
      ...parts,
    ]
      .map(([id, names]) => ({
        id,
        kind: animationKind(id),
        parts: names,
      }))
      .sort(
        (a, b) =>
          ANIMATION_KIND_ORDER.indexOf(a.kind) -
            ANIMATION_KIND_ORDER.indexOf(b.kind) ||
          a.id.localeCompare(b.id, "en", {
            numeric: true,
          }),
      );
  }

  /**
   * The length of what's playing, in seconds: the part played once (the
   * intro of the lobby sequence, or the whole scenario) and the part that
   * loops (the idle loop, or the animation played on its own). Until the idle
   * begins, when it will is estimated from the intro.
   */
  get playbackLength(): MemorialLobbyPlaybackLength {
    return this.playbackLengthWith(this.talks);
  }

  playbackLengthWith(
    talks: MemorialLobbyTalkTiming[],
  ): MemorialLobbyPlaybackLength {
    const main = this.main;

    if (!main) {
      return {
        intro: 0,
        loop: 0,
      };
    }

    const { data } = main.skeleton;

    function length(name: string | undefined) {
      return (name && data.findAnimation(name)?.duration) || 0;
    }

    if (this.selected) {
      return {
        intro: 0,
        loop: this.animationLength(this.selected),
      };
    }

    const timeline = this.sceneData?.timeline;
    const mainName = this.spines.find((s) => s.spine === main)?.name;

    const held = timeline?.clips.find(
      (clip) => clip.holdAfterEnd && clip.skeleton === mainName,
    );

    const loop = held
      ? length(held.animation)
      : (restingAnimation(data)?.duration ?? 0);

    const intro =
      this.idleStartedAt ??
      (timeline
        ? (held?.start ?? timeline.duration)
        : (introAnimation(data)?.duration ?? 0));

    if (this.scenario) {
      return {
        intro: this.scenarioLength(intro, this.matchTalks(talks)),
        loop: 0,
      };
    }

    return {
      intro,
      loop,
    };
  }

  private scenarioLength(introLength: number, talks: LobbyTalk[]) {
    const lengths = talks.map((talk) => this.talkLength(talk) + SCENARIO_PAUSE);

    return introLength + SCENARIO_PAUSE + sum(lengths);
  }

  /** The size of the in-game screen at the scene's own scale, in pixels. */
  get nativeSize(): MemorialLobbySize | null {
    const bounds = this.frame;

    if (!bounds) {
      return null;
    }

    const width = Math.min(bounds.width, bounds.height * SCENE_ASPECT);

    // Even sizes, which video encoders need.
    return {
      width: Math.round(width / 2) * 2,
      height: Math.round(width / SCENE_ASPECT / 2) * 2,
    };
  }

  /**
   * Plays one of `animations` on a loop, with the rest of the scene as it is
   * once the intro is over, or the lobby sequence again with `null`.
   * `SCENARIO` plays the sequence with every talk in it. Touches work while an
   * idle animation plays.
   */
  playAnimation(id: string | null) {
    const scenario = id === SCENARIO;

    const animation =
      id === null || scenario ? null : this.animations.find((a) => a.id === id);

    if (!this.main || animation === undefined) {
      return;
    }

    this.reset();
    this.selected = animation;
    this.scenario = scenario;

    if (animation) {
      this.startAnimation(animation);
    } else {
      this.startSequence();
    }
  }

  /** Puts every skeleton back where it starts, with nothing playing. */
  private reset() {
    for (const { spine, initial } of this.spines) {
      spine.state.clearTracks();
      spine.skeleton.setToSetupPose();

      for (const constraint of spine.skeleton.physicsConstraints) {
        constraint.reset();
      }

      spine.position.set(initial.x, initial.y);
      spine.rotation = initial.rotation;
      spine.scale.set(initial.scaleX, initial.scaleY);
      spine.visible = initial.visible;
    }

    this.time = 0;
    this.timelineStarted.clear();
    this.timelineEnded.clear();
    this.idleStartedAt = null;
    this.sceneryLoopsStarted = false;
    this.blockedUntil = 0;
    this.randomIdleAt.clear();

    this.talk = null;
    this.nextTalk = 0;
    this.scenarioNextAt = null;
    this.events.silence?.();
    this.updateSubtitle();

    this.touchMode = null;
    this.lookTarget = null;
    this.activeArea = null;
    this.activeAreaTriggered = false;
    this.draggedBones.clear();
    this.dragBone = null;
    this.dragRest = null;

    this.lookOffset = {
      x: 0,
      y: 0,
    };

    this.dragOffset = {
      x: 0,
      y: 0,
    };

    this.effects?.reset();
  }

  private startAnimation(animation: MemorialLobbyAnimation) {
    const main = this.main;

    if (!main) {
      return;
    }

    const timeline = this.sceneData?.timeline;

    this.effects?.start();

    // The rest of the scene shows as the intro leaves it.
    if (timeline) {
      for (const { skeleton, keys } of timeline.activations) {
        const entry = this.spines.find((s) => s.name === skeleton);
        const last = keys.at(-1);

        if (entry && last) {
          entry.spine.visible = last.active;
        }
      }

      for (const { skeleton, keys } of timeline.transforms ?? []) {
        const spine = this.spineNamed(skeleton);
        const key = keys.at(-1);

        if (spine && key) {
          placeSkeleton(spine, key);
        }
      }

      this.effects?.syncTimeline(Number.POSITIVE_INFINITY);

      for (const clip of timeline.clips) {
        const spine = this.spineNamed(clip.skeleton);
        const held = spine?.skeleton.data.findAnimation(clip.animation);

        if (clip.holdAfterEnd && spine && spine !== main && held) {
          spine.state.setAnimationWith(clip.track, held, true);
        }
      }
    }

    for (const { spine, name } of this.spines) {
      if (spine !== main && !this.timelineSkeletons.has(name)) {
        this.start(spine, {
          withIntro: false,
        });
      }
    }

    // Intros and idles play on their own; anything else plays over the idle,
    // as talks and reactions do in the game.
    const standalone =
      animation.kind === "intro" ||
      (animation.kind === "idle" && !REPEAT_ANIMATION_RE.test(animation.id));

    const { data } = main.skeleton;
    const resting = standalone ? null : restingAnimation(data);

    if (resting) {
      main.state.setAnimationWith(0, resting, true);
    }

    const tracks = standalone
      ? [
          0,
          INTERACTION_MOUTH_TRACK,
        ]
      : [
          INTERACTION_BODY_TRACK,
          INTERACTION_MOUTH_TRACK,
        ];

    animation.parts.forEach((name, idx) => {
      const part = data.findAnimation(name);
      const track = tracks[idx];

      if (part && track !== undefined) {
        main.state.setAnimationWith(track, part, true);
      }
    });

    this.startSceneryLoops();

    if (animation.kind === "idle") {
      this.idleStartedAt = 0;
    }

    this.followSelectedTalk();
  }

  private followSelectedTalk() {
    const { selected } = this;
    const talk = this.talks.find((t) => t.animation.id === selected?.id);

    if (!talk) {
      return;
    }

    const length = this.animationLength(talk.animation);

    this.talkPlays += 1;

    this.talk = {
      group: talk.group,
      subtitles: talk.subtitles,
      startedAt: length > 0 ? this.time - (this.time % length) : this.time,
      length,
      loops: true,
    };

    this.events.talk?.(talk.group);
  }

  setTalks(talks: MemorialLobbyTalkTiming[]) {
    this.talks = this.matchTalks(talks);

    // They may come after a talk was selected, when they're slow to load.
    if (!this.talk) {
      this.followSelectedTalk();
    }
  }

  private matchTalks(talks: MemorialLobbyTalkTiming[]): LobbyTalk[] {
    const { animations } = this;

    return talks.flatMap((talk) => {
      const animation = animations.find((a) => talkGroup(a) === talk.group);

      return animation
        ? [
            {
              ...talk,
              animation,
            },
          ]
        : [];
    });
  }

  get hasTalks() {
    return this.talks.length > 0;
  }

  get playsTalks() {
    return (
      (this.scenario && this.hasTalks) ||
      this.talks.some((talk) => talk.animation.id === this.selected?.id)
    );
  }

  /**
   * Plays the next talk over the idle loop, cutting off the one playing (which
   * the game doesn't allow), and starts over after the last one, which also
   * replays the full scenario's talks. Not during the intro or a clip that
   * blocks interactions.
   */
  playNextTalk() {
    if (
      !this.hasTalks ||
      this.idleStartedAt === null ||
      this.time < this.blockedUntil ||
      (this.selected && REPEAT_ANIMATION_RE.test(this.selected.id))
    ) {
      return;
    }

    if (this.nextTalk >= this.talks.length) {
      this.nextTalk = 0;
    }

    const talk = this.talks[this.nextTalk];

    this.nextTalk += 1;
    this.scenarioNextAt = null;
    this.startTalk(talk);
  }

  /**
   * Plays a talk's body (`_A`) and mouth (`_M`) on the interaction tracks,
   * each followed by the matching `End` animation when there is one (e.g.
   * `Talk_01` → `TalkEnd_01`).
   */
  private startTalk(talk: LobbyTalk) {
    const spine = this.main;

    if (!spine) {
      return;
    }

    const { state } = spine;
    const { id } = talk.animation;

    for (const [track, suffix] of [
      [
        INTERACTION_BODY_TRACK,
        "_A",
      ],
      [
        INTERACTION_MOUTH_TRACK,
        "_M",
      ],
    ] as const) {
      const name = `${id}${suffix}`;
      const endName = `${id.replace("_", "End_")}${suffix}`;

      if (!hasAnimation(spine, name)) {
        state.setEmptyAnimation(track, MIX_DURATION);
        continue;
      }

      // With nothing on the track, Spine would snap straight to the pose.
      if (state.getCurrent(track)) {
        state.setAnimation(track, name, false);
      } else {
        state.setEmptyAnimation(track, 0);
        state.addAnimation(track, name, false, 0).mixDuration = MIX_DURATION;
      }

      if (hasAnimation(spine, endName)) {
        state.addAnimation(track, endName, false, 0);
      }

      state.addEmptyAnimation(track, MIX_DURATION, 0);
    }

    this.events.silence?.();
    this.talkPlays += 1;

    this.talk = {
      group: talk.group,
      subtitles: talk.subtitles,
      startedAt: this.time,
      length: this.talkLength(talk),
      loops: false,
    };

    this.events.talk?.(talk.group);
  }

  private talkLength({ animation, subtitles }: LobbyTalk) {
    return Math.max(
      this.animationLength(animation),
      sum(subtitles) + SUBTITLE_FADE * Math.max(0, subtitles.length - 1),
    );
  }

  private animationLength({ parts }: MemorialLobbyAnimation) {
    const data = this.main?.skeleton.data;

    return Math.max(
      0,
      ...parts.map((name) => data?.findAnimation(name)?.duration ?? 0),
    );
  }

  private updateTalk() {
    const { talk } = this;

    const lead = talk?.loops ? TALK_LOOP_LEAD : 0;

    if (talk && this.time >= talk.startedAt + talk.length - lead) {
      if (talk.loops) {
        // The voice may have been switched, which changes the timings.
        const current = this.talks.find((t) => t.group === talk.group);

        talk.subtitles = current?.subtitles ?? talk.subtitles;
        talk.startedAt += talk.length;
        this.talkPlays += 1;
        this.events.silence?.();
      } else {
        this.talk = null;
      }
    }

    if (this.scenario && !this.talk) {
      this.updateScenario();
    }

    this.updateSubtitle();
  }

  private updateScenario() {
    if (this.idleStartedAt === null || this.nextTalk >= this.talks.length) {
      return;
    }

    this.scenarioNextAt ??= this.time + SCENARIO_PAUSE;

    if (this.time >= this.scenarioNextAt && !this.interacting) {
      this.playNextTalk();
    }
  }

  private updateSubtitle() {
    const subtitle = this.currentSubtitle();
    const shown = this.shownSubtitle;

    if (subtitle?.play === shown?.play && subtitle?.index === shown?.index) {
      return;
    }

    this.shownSubtitle = subtitle;
    this.events.subtitle?.(subtitle);
  }

  private currentSubtitle(): MemorialLobbySubtitle | null {
    const { talk } = this;

    if (!talk) {
      return null;
    }

    let end = talk.startedAt;

    for (const [index, duration] of talk.subtitles.entries()) {
      end += duration;

      if (this.time < end) {
        return {
          play: this.talkPlays,
          talk: talk.group,
          index,
        };
      }

      end += SUBTITLE_FADE;
    }

    return null;
  }

  /**
   * Whether the character reacts to touches right now. Not during the intro,
   * which moves a virtual camera around and makes it look jarring, nor while
   * a talk or a clip that blocks touches (a yawn) plays.
   */
  get canTouch() {
    return (
      (this.lookBone !== null || this.hasTouchAreas) &&
      !this.talk &&
      this.idleStartedAt !== null &&
      this.time >= this.blockedUntil
    );
  }

  /**
   * Adds the tracks the touch areas' clips play on (following the clips
   * they chain into, sync and end with) to the reaction tracks.
   */
  private collectReactionTracks() {
    const controller = this.sceneData?.controller;

    if (!controller) {
      return;
    }

    const seen = new Set<number>();

    const visit = (idx: number | null) => {
      if (idx === null || seen.has(idx)) {
        return;
      }

      seen.add(idx);

      const clip = controller.clips[idx];

      if (!clip) {
        return;
      }

      this.reactionTracks.add(clip.track);
      visit(clip.next);

      for (const sync of clip.sync) {
        visit(sync);
      }
    };

    for (const area of this.sceneData?.touch ?? []) {
      visit(area.clip);
      visit(area.endClip);
    }

    // Tracks the idle, its scenery loops and the random clips play on are
    // always busy; they don't say anything about interactions.
    for (const idx of [
      ...controller.idle,
      ...controller.randomIdle,
    ]) {
      const clip = controller.clips[idx];
      this.reactionTracks.delete(clip.track);

      for (const sync of clip.sync) {
        this.reactionTracks.delete(controller.clips[sync].track);
      }
    }
  }

  /**
   * Whether the player is interacting: a touch is held, or a touch or talk
   * reaction is still playing.
   */
  private get interacting() {
    if (this.touchMode !== null || this.activeArea !== null || this.talk) {
      return true;
    }

    const state = this.main?.state;

    if (!state) {
      return false;
    }

    for (const track of this.reactionTracks) {
      const name = state.getCurrent(track)?.animation?.name;

      if (name && name !== "<empty>") {
        return true;
      }
    }

    return false;
  }

  /** Whether touches use the game's touch areas (scene data) instead of guesses. */
  private get hasTouchAreas() {
    return (this.sceneData?.touch.length ?? 0) > 0;
  }

  /**
   * Lobbies have a `Touch_Eye` bone (under the head) that the eyes, and
   * through `Touch_Point`, the head and hair, follow via transform
   * constraints. Moving it towards the cursor makes the character look there.
   */
  private setupLook(spine: Spine) {
    const bones = spine.skeleton.bones;

    this.lookBone = bones.find((b) => /^touch_eye$/i.test(b.data.name)) ?? null;

    this.touchPointBone =
      bones.find((b) => /^touch_point$/i.test(b.data.name)) ?? null;

    // The touch bones hang off the head. Looking it up by name isn't reliable:
    // some rigs spell it differently or have more than one `Head_Rot`.
    this.lookOrigin =
      this.lookBone?.parent ??
      bones.find((b) => b.data.name === "Head_Rot") ??
      null;

    this.cheekPrefix =
      [
        "Pinch",
        "Touch",
      ].find((prefix) =>
        firstAnimation(spine, touchAnimationNames(prefix, "_M").intro),
      ) ?? null;

    this.handBone = hasAnimation(spine, "HandFollow_01_M")
      ? findHandFollowBone(spine)
      : null;

    this.handSpotSlots =
      this.handBone && !/^handfollow$/i.test(this.handBone.data.name)
        ? findFingerSlots(spine, this.handBone)
        : [];

    this.cheekDragBones =
      this.cheekPrefix === "Pinch"
        ? findCheekDragBones(spine, this.cheekPrefix)
        : [];

    if (!this.lookBone && !this.hasTouchAreas) {
      return;
    }

    spine.beforeUpdateWorldTransforms = () => this.applyLook();
    spine.afterUpdateWorldTransforms = () => this.restoreLook();
  }

  private toSkeletonSpace(x: number, y: number) {
    return this.scene.toLocal(new PIXI.Point(x, y));
  }

  /**
   * A frame anchored on the head, from the current pose: the pivot, the unit
   * vector towards the crown (`Touch_Point`) and the distance to it, which
   * scales with how big the head is on screen.
   */
  private get headFrame(): HeadFrame | null {
    const head = this.lookOrigin;
    const crown = this.touchPointBone;

    if (!head || !crown) {
      return null;
    }

    const dx = crown.worldX - head.worldX;
    const dy = crown.worldY - head.worldY;

    const size = Math.hypot(dx, dy);

    if (size === 0) {
      return null;
    }

    return {
      x: head.worldX,
      y: head.worldY,
      ux: dx / size,
      uy: dy / size,
      size,
    };
  }

  /**
   * Zones that react to presses, in priority order, in skeleton space. Only
   * used for lobbies without touch areas.
   */
  private get zones() {
    const head = this.headFrame;

    if (!head) {
      return [];
    }

    const zones: TouchZone[] = [];

    if (this.handBone) {
      const finger = centroid(this.handSpotSlots);

      zones.push({
        mode: "hand",
        x: finger?.x ?? this.handBone.worldX,
        y: finger?.y ?? this.handBone.worldY,
        radius: (finger ? FINGER_ZONE_RADIUS : HAND_ZONE_RADIUS) * head.size,
      });
    }

    if (this.cheekPrefix) {
      zones.push({
        mode: "cheek",
        ...pointAlongHead(head, CHEEK_ZONE_CENTER),
        radius: CHEEK_ZONE_RADIUS * head.size,
      });
    }

    zones.push({
      mode: "pat",
      ...pointAlongHead(head, PAT_ZONE_CENTER),
      radius: PAT_ZONE_RADIUS * head.size,
    });

    return zones;
  }

  /** The touch area under a point in canvas (CSS pixel) coordinates. */
  private touchAreaAt(x: number, y: number) {
    const point = this.toSkeletonSpace(x, y);
    const areas = this.sceneData?.touch ?? [];

    for (const kind of TOUCH_AREA_PRIORITY) {
      for (const area of areas) {
        if (
          area.kind === kind &&
          isInPolygon(point.x, point.y, area.area.map(fromSpine))
        ) {
          return area;
        }
      }
    }

    return null;
  }

  /**
   * The spot that reacts specially (head, cheeks, hand) at a point in canvas
   * (CSS pixel) coordinates, or `null` where touches just make the character
   * look.
   */
  zoneAt(x: number, y: number): TouchMode | null {
    if (this.hasTouchAreas) {
      const area = this.touchAreaAt(x, y);
      const mode = area && touchAreaMode(area);

      return mode === "look" ? null : mode;
    }

    const point = this.toSkeletonSpace(x, y);

    const zone = this.zones.find(
      (z) => Math.hypot(point.x - z.x, point.y - z.y) <= z.radius,
    );

    return zone?.mode ?? null;
  }

  /**
   * Starts a touch at a point in canvas (CSS pixel) coordinates. With the
   * lobby's touch areas, the area pressed decides what happens (see
   * `startAreaTouch`). Otherwise, touching the head pats it, the cheeks pinch
   * or poke them and the hand (in lobbies that have those) makes it follow
   * the pointer; touching anywhere else makes the character look at the
   * pointer. The gaze follows the pointer while held.
   */
  startTouch(x: number, y: number): TouchMode | null {
    const spine = this.main;

    if (!spine || !this.canTouch) {
      return null;
    }

    if (this.hasTouchAreas) {
      return this.startAreaTouch(x, y, spine);
    }

    const mode: TouchMode = this.zoneAt(x, y) ?? "look";
    const prefix = this.touchPrefix(mode);

    const variants = touchVariants(spine, prefix);

    this.touchVariant =
      variants[Math.floor(Math.random() * variants.length)] ?? "";

    this.touchMode = mode;
    this.lookTarget = this.toSkeletonSpace(x, y);

    const dragBone = this.dragBoneFor(mode, this.lookTarget);

    if (dragBone) {
      // Let a previous drag's leftover offset settle on its own bone first.
      if (this.dragBone !== dragBone) {
        this.dragOffset = {
          x: 0,
          y: 0,
        };
      }

      this.dragBone = dragBone;

      this.dragRest = {
        x: dragBone.worldX,
        y: dragBone.worldY,
      };

      this.dragLimit = mode === "hand" ? HAND_MAX_OFFSET : CHEEK_MAX_STRETCH;
      this.dragOutward = null;

      const head = this.lookOrigin;

      if (mode === "cheek" && head) {
        const ox = dragBone.worldX - head.worldX;
        const oy = dragBone.worldY - head.worldY;

        const length = Math.hypot(ox, oy);

        if (length > 0) {
          this.dragOutward = {
            x: ox / length,
            y: oy / length,
          };
        }
      }
    } else {
      this.dragRest = null;
    }

    for (const [track, suffix] of [
      [
        TOUCH_MOUTH_TRACK,
        "_M",
      ],
      [
        TOUCH_BODY_TRACK,
        "_A",
      ],
    ] as const) {
      const names = touchAnimationNames(prefix, suffix, this.touchVariant);
      const intro = firstAnimation(spine, names.intro);
      const loop = firstAnimation(spine, names.loop);

      if (!intro) {
        spine.state.setEmptyAnimation(track, MIX_DURATION);
        continue;
      }

      // Most lobbies have a single pose (`Pat_01`), but some split it into a
      // transition from the idle pose (`Pat_01`) and a loop (`Pat_02`) that
      // starts where the transition ends. Either way `Pat_01` plays once:
      // looping a transition would keep snapping back to the idle pose, and a
      // non-looping entry holds its last frame.
      //
      // With nothing on the track (the previous touch fully ended), Spine
      // would snap straight to the pose; crossfade in from the setup pose.
      if (spine.state.getCurrent(track)) {
        spine.state.setAnimation(track, intro, false);
      } else {
        spine.state.setEmptyAnimation(track, 0);

        spine.state.addAnimation(track, intro, false, 0).mixDuration =
          MIX_DURATION;
      }

      if (loop) {
        const entry = spine.state.addAnimation(track, loop, true, 0);
        entry.mixDuration = 0;
      }
    }

    return mode;
  }

  /**
   * The bone a touch drags: hand-follow drags the hand; pinching stretches the
   * cheek nearest the press.
   */
  private dragBoneFor(mode: TouchMode, point: MemorialLobbyPoint) {
    if (mode === "hand") {
      return this.handBone;
    }

    if (mode === "cheek") {
      return nearestBone(this.cheekDragBones, point);
    }

    return null;
  }

  /**
   * Starts a touch on one of the game's touch areas: its bone follows the
   * pointer within the area's limits, and once the press has lasted the
   * area's trigger delay, its clip plays.
   */
  private startAreaTouch(x: number, y: number, spine: Spine) {
    const area = this.touchAreaAt(x, y);
    const mode = area && touchAreaMode(area);

    if (!area || !mode) {
      return null;
    }

    this.touchMode = mode;
    this.lookTarget = this.toSkeletonSpace(x, y);
    this.activeArea = area;
    this.activeAreaSince = this.time;
    this.activeAreaTriggered = false;

    const bone = area.bone ? spine.skeleton.findBone(area.bone) : null;

    if (bone && area.origin) {
      const dragged = this.draggedBones.get(bone);

      if (dragged) {
        dragged.area = area;
      } else {
        this.draggedBones.set(bone, {
          area,
          bone,
          position: {
            ...area.origin,
          },
          saved: null,
        });
      }
    }

    this.updateTouchTrigger();

    return mode;
  }

  private updateTouchTrigger() {
    const area = this.activeArea;

    if (
      !area ||
      this.activeAreaTriggered ||
      this.time - this.activeAreaSince < area.triggerDelay
    ) {
      return;
    }

    this.activeAreaTriggered = true;

    if (area.clip !== null) {
      this.playClip(area.clip);
    }
  }

  private endAreaTouch() {
    const area = this.activeArea;
    const controller = this.sceneData?.controller;

    this.activeArea = null;

    if (!area || !this.activeAreaTriggered || !controller) {
      return;
    }

    if (area.endClip !== null) {
      this.playClip(area.endClip);
    } else if (area.clip !== null) {
      const clip = controller.clips[area.clip];

      for (const idx of [
        area.clip,
        ...clip.sync,
      ]) {
        this.main?.state.setEmptyAnimation(
          controller.clips[idx].track,
          clip.outroMix ?? MIX_DURATION,
        );
      }
    }
  }

  private touchPrefix(mode: TouchMode) {
    switch (mode) {
      case "pat":
        return "Pat";
      case "cheek":
        return this.cheekPrefix ?? "Pat";
      case "hand":
        return "HandFollow";
      default:
        return "Look";
    }
  }

  moveTouch(x: number, y: number) {
    if (this.lookTarget) {
      this.lookTarget = this.toSkeletonSpace(x, y);
    }
  }

  endTouch() {
    const spine = this.main;
    const mode = this.touchMode;

    if (!spine || !mode) {
      return;
    }

    this.touchMode = null;
    this.lookTarget = null;
    this.dragRest = null;

    if (this.hasTouchAreas) {
      this.endAreaTouch();
      return;
    }

    const prefix = this.touchPrefix(mode);

    for (const [track, suffix] of [
      [
        TOUCH_MOUTH_TRACK,
        "_M",
      ],
      [
        TOUCH_BODY_TRACK,
        "_A",
      ],
    ] as const) {
      const endName = firstAnimation(
        spine,
        touchAnimationNames(prefix, suffix, this.touchVariant).end,
      );

      if (endName) {
        spine.state.setAnimation(track, endName, false);
        spine.state.addEmptyAnimation(track, MIX_DURATION, 0);
      } else {
        spine.state.setEmptyAnimation(track, MIX_DURATION);
      }
    }
  }

  private applyLook() {
    const now = performance.now();

    const dt = this.lastLookUpdate
      ? Math.min((now - this.lastLookUpdate) / 1000, 0.1)
      : 0;

    this.lastLookUpdate = now;

    if (this.hasTouchAreas) {
      this.applyDraggedBones(dt);
      return;
    }

    const bone = this.lookBone;
    const origin = this.lookOrigin;
    const parent = bone?.parent;

    if (!bone || !origin || !parent) {
      return;
    }

    // Desired offset of the target from its resting place, in skeleton space.
    // Pinching holds the head where the rig puts it (it follows the stretched
    // cheek) instead of turning it towards the pointer like a pat.
    let desiredX = 0;
    let desiredY = 0;

    if (this.lookTarget && this.touchMode !== "cheek") {
      const frameWidth = this.frame?.width ?? 3000;

      const dx = this.lookTarget.x - origin.worldX;
      const dy = this.lookTarget.y - origin.worldY;

      const distance = Math.hypot(dx, dy);

      if (distance > 0) {
        const strength = Math.min(
          distance / (frameWidth * LOOK_SATURATION_DISTANCE),
          1,
        );

        const magnitude = frameWidth * LOOK_MAX_OFFSET * strength;

        desiredX = (dx / distance) * magnitude;
        desiredY = (dy / distance) * magnitude;
      }
    }

    // Dragging (hand-follow, cheek stretch): move the bone from where it was
    // when pressed towards the pointer, within reach.
    let desiredDragX = 0;
    let desiredDragY = 0;

    const head = this.headFrame;

    if (this.dragRest && this.lookTarget && head) {
      let dx = this.lookTarget.x - this.dragRest.x;
      let dy = this.lookTarget.y - this.dragRest.y;

      // A cheek can be pulled away from the face, not pushed into it.
      const outward = this.dragOutward;

      if (outward) {
        const along = dx * outward.x + dy * outward.y;
        const sideX = dx - along * outward.x;
        const sideY = dy - along * outward.y;
        const pull = Math.max(0, along);

        dx = outward.x * pull + sideX * CHEEK_SIDEWAYS_STRETCH;
        dy = outward.y * pull + sideY * CHEEK_SIDEWAYS_STRETCH;
      }

      const distance = Math.hypot(dx, dy);
      const reach = Math.min(distance, this.dragLimit * head.size);

      if (distance > 0) {
        desiredDragX = (dx / distance) * reach;
        desiredDragY = (dy / distance) * reach;
      }
    }

    const ease = 1 - Math.exp(-LOOK_RESPONSIVENESS * dt);

    this.lookOffset.x += (desiredX - this.lookOffset.x) * ease;
    this.lookOffset.y += (desiredY - this.lookOffset.y) * ease;
    this.dragOffset.x += (desiredDragX - this.dragOffset.x) * ease;
    this.dragOffset.y += (desiredDragY - this.dragOffset.y) * ease;

    this.lookApplied = offsetBone(bone, this.lookOffset);

    if (this.dragBone) {
      this.dragApplied = offsetBone(this.dragBone, this.dragOffset);
    }
  }

  /**
   * Moves the bones of touch areas like the game does: the pressed area's
   * bone eases towards the pointer (in its parent's coordinates, clamped to
   * the area's limits), and once released, back to its resting position, at
   * the area's follow speeds. A bone is left to its animations again once it
   * has settled.
   */
  private applyDraggedBones(dt: number) {
    const pointer = this.lookTarget;

    for (const dragged of this.draggedBones.values()) {
      const { area, bone, position } = dragged;

      const origin = area.origin;
      const parent = bone.parent;

      if (!origin || !parent) {
        continue;
      }

      const pressed = this.activeArea === area && pointer !== null;

      let target = origin;

      if (pressed && area.min && area.max) {
        const local = parent.worldToLocal(new Vector2(pointer.x, pointer.y));

        target = {
          x: clamp(local.x, area.min.x, area.max.x),
          y: clamp(local.y, area.min.y, area.max.y),
        };
      }

      // Follow speeds are fractions of the remaining distance per frame at
      // 60 fps.
      const speed = (pressed ? area.dragSpeed : area.releaseSpeed) || 0.2;
      const ease = 1 - (1 - Math.min(speed, 1)) ** (dt * 60);

      position.x += (target.x - position.x) * ease;
      position.y += (target.y - position.y) * ease;

      if (
        !pressed &&
        Math.hypot(position.x - origin.x, position.y - origin.y) < 0.05
      ) {
        this.draggedBones.delete(bone);
        continue;
      }

      dragged.saved = {
        x: bone.x,
        y: bone.y,
      };

      bone.x = position.x;
      bone.y = position.y;
    }
  }

  // Undo the offset once world transforms are computed, so it doesn't pile up
  // on frames where no animation keys the bone.
  private restoreLook() {
    for (const dragged of this.draggedBones.values()) {
      if (dragged.saved) {
        dragged.bone.x = dragged.saved.x;
        dragged.bone.y = dragged.saved.y;
        dragged.saved = null;
      }
    }

    if (!this.lookBone) {
      return;
    }

    this.lookBone.x -= this.lookApplied.x;
    this.lookBone.y -= this.lookApplied.y;

    this.lookApplied = {
      x: 0,
      y: 0,
    };

    if (this.dragBone) {
      this.dragBone.x -= this.dragApplied.x;
      this.dragBone.y -= this.dragApplied.y;
    }

    this.dragApplied = {
      x: 0,
      y: 0,
    };
  }

  private readonly drawZoneOverlay = () => {
    const overlay = this.zoneOverlay;

    if (!overlay) {
      return;
    }

    // Keep the outline a constant width on screen regardless of zoom.
    const lineWidth = 3 / (this.scene.scale.x || 1);
    overlay.clear();

    if (this.hasTouchAreas) {
      for (const area of this.sceneData?.touch ?? []) {
        const mode = touchAreaMode(area);

        if (!mode || mode === "look") {
          continue;
        }

        const color = ZONE_COLORS[mode];

        overlay.lineStyle(lineWidth, color, 1);
        overlay.beginFill(color, 0.15);
        overlay.drawPolygon(area.area.map(fromSpine));
        overlay.endFill();
      }

      return;
    }

    for (const zone of this.zones) {
      const color = ZONE_COLORS[zone.mode];

      overlay.lineStyle(lineWidth, color, 1);
      overlay.beginFill(color, 0.15);
      overlay.drawCircle(zone.x, zone.y, zone.radius);
      overlay.endFill();
    }
  };

  /** Debug aid: draws the touch zones on top of the lobby. */
  setShowZones(show: boolean) {
    if (show && !this.zoneOverlay) {
      this.zoneOverlay = new PIXI.Graphics();
      this.scene.addChild(this.zoneOverlay);
      this.app.ticker.add(this.drawZoneOverlay);
    } else if (!show && this.zoneOverlay) {
      this.app.ticker.remove(this.drawZoneOverlay);
      this.zoneOverlay.destroy();
      this.zoneOverlay = null;
    }
  }

  /**
   * Renders the current frame and encodes it as a PNG. With `native`, the
   * frame is rendered at the lobby's native resolution, as far as the GPU
   * allows, instead of the canvas's resolution.
   */
  screenshot({ native = false }: { native?: boolean } = {}): Promise<Blob> {
    const renderer = this.app.renderer as PIXI.Renderer;
    const { width, height } = this.app.screen;
    const resolution = renderer.resolution;

    // Raising the resolution keeps the layout (in CSS pixels) the same, so the
    // scene doesn't need refitting, only the backing buffer grows.
    const nativeResolution = native
      ? Math.min(
          1 / (this.scene.scale.x || 1),
          maxRenderSize(renderer.gl) / Math.max(width, height),
        )
      : resolution;

    const upscaled = nativeResolution > resolution;

    if (upscaled) {
      renderer.resolution = nativeResolution;
      renderer.resize(width, height);
    }

    // The drawing buffer isn't preserved between frames, so the canvas has to
    // be copied in the same task it's rendered in (`toBlob` copies it
    // synchronously). That also means the upscaled frame is never painted.
    this.render();

    const canvas = this.app.view as HTMLCanvasElement;

    const blob = new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Failed to encode the lobby screenshot"));
        }
      }, "image/png");
    });

    if (upscaled) {
      renderer.resolution = resolution;
      renderer.resize(width, height);
      this.render();
    }

    return blob;
  }

  resize(width: number, height: number) {
    this.app.renderer.resize(width, height);
    this.fit();
  }

  private fit() {
    if (!this.frame) {
      return;
    }

    // Measured against what's visible now, so call `resize` once a selected
    // animation has set the scene up.
    const bounds =
      this.aspect > SCENE_ASPECT
        ? widenFrame(
            this.frame,
            this.aspect,
            this.spines.map(({ spine }) => spine),
          )
        : this.frame;

    const { width, height } = this.app.screen;

    // Crop the frame to a centered window, then cover the canvas with it.
    const windowWidth = Math.min(bounds.width, bounds.height * this.aspect);
    const windowHeight = windowWidth / this.aspect;
    const scale = Math.max(width / windowWidth, height / windowHeight);

    this.scene.scale.set(scale);

    this.scene.position.set(
      width / 2 - (bounds.x + bounds.width / 2) * scale,
      height / 2 - (bounds.y + bounds.height / 2) * scale,
    );
  }

  private destroyTextures() {
    for (const texture of this.textures) {
      texture.destroy();
    }

    this.textures = [];
  }

  destroy() {
    this.destroyed = true;

    this.app.ticker.remove(this.tick);
    this.app.ticker.remove(this.render, this);
    this.linearFrame?.destroy();
    this.linearFrame = null;
    this.effects?.destroy();
    this.effects = null;

    // Not on the stage when it's drawn through the linear frame.
    this.scene.destroy({
      children: true,
    });

    this.destroyTextures();

    this.app.destroy(false, {
      children: true,
      texture: true,
      baseTexture: true,
    });
  }
}
