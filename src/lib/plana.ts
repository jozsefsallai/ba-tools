import { clamp } from "@/lib/math";
import { PlanaCheek, type Point } from "@/lib/plana-cheek";
import type { PlanaExpression } from "@/lib/plana-expressions";
import { PLANA_HEIGHT, PLANA_WIDTH } from "@/lib/plana-size";
import { type SpineFiles, SpineRenderer } from "@/lib/spine";

const FILES: SpineFiles = {
  skeletonUrl: new URL("../assets/plana/plana.skel.gz", import.meta.url).href,
  atlasUrl: new URL("../assets/plana/plana.atlas", import.meta.url).href,
  textureUrl: new URL("../assets/plana/plana.webp", import.meta.url).href,
};

// Leaves room above for the halos. Her feet are cut off on purpose, as she
// stands at the bottom edge of whatever shows her.
const PLACEMENT = {
  x: 260,
  y: 602,
  scale: 0.4,
};

/** What can be patted, around the `Touch_Point` bone. */
const HEAD = {
  left: 45,
  right: 85,
  top: 60,
  bottom: 25,
};

/** Around the `Mouth_01` bone. The sides are as seen on the screen. */
const CHEEKS = {
  left: {
    x: -33,
    y: -7,
  },
  right: {
    x: 33,
    y: -8,
  },
};

const CHEEK_RADIUS = 20;

/** Her skin and what's drawn on it. The rest of her face stays in place. */
const CHEEK_SLOTS = [
  "Head_01",
  "Head_Shadow_07",
  "Head_Shadow_08",
  "Head_Shadow_05",
  "Head_Shadow_04",
  "Head_Shadow_02",
  "Head_Shadow_01",
  "L_Flush_01",
  "R_Flush_01",
  "Flush_02",
];

const CHEEK_MAX_EDGE = 16;

// Higher tracks draw over lower ones, and an animation that ended keeps its
// last frame on until its track is cleared.
const TRACKS = {
  body: 0,
  expression: 1,
  blink: 2,
  patMotion: 3,
  patFace: 4,
  halo: 5,
};

const EXPRESSION_ANIMATIONS: Record<PlanaExpression, string> = {
  idle: "Idle_01",
  slight_smile: "03",
  serious: "04",
  yelling: "05",
  worried: "06",
  shocked: "07",
  shocked_normal_halo: "08",
  sparkly_eyes: "09",
  loudly_yelling: "10",
  attentive: "11",
  sad: "12",
  disappointed: "12",
  confused: "13",
  embarrassed: "14",
  mouth_open: "15",
  happy: "16",
  loved: "17",
  intense_stare: "19",
  mad: "20",
  sleeping: "99",
  thinking: "99",
  closed_eyes: "99",
};

const CLOSED_EYE_EXPRESSIONS = new Set<PlanaExpression>([
  "confused",
  "embarrassed",
  "happy",
  "loved",
  "sleeping",
  "thinking",
  "closed_eyes",
]);

const MIN_BLINK_GAP = 3;
const MAX_BLINK_GAP = 7;

/** When `Eye_Close_01` closes and opens the eyes, in seconds. */
const BLINK_CLOSED_AT = 0.067;
const BLINK_OPEN_AT = 0.16;

const HEART_HALO_AFTER = 6;
const EMBARRASSED_AFTER = 10;

const PINCH_EMBARRASSED_AFTER = 5;

const KEY_PULL: Record<PlanaCheekSide, Point> = {
  left: {
    x: -40,
    y: 8,
  },
  right: {
    x: 40,
    y: 8,
  },
};

const PULL_LOOK = 0.4;

const PAT_STEP = 2;
const PAT_RANGE = 30;
const PAT_RETURN_SPEED = 200;
const PAT_MIX_DURATION = 0.1;

const SHAKE_KEYFRAMES = {
  transform: [
    "translateX(0)",
    "translateX(-5px)",
    "translateX(5px)",
    "translateX(-5px)",
    "translateX(0)",
  ],
};

const SHAKE_TIMING = {
  duration: 200,
  easing: "ease-in-out",
};

/** How far the look target moves, and how far away the pointer has to be. */
const LOOK_RANGE = 60;
const LOOK_DISTANCE = 400;
const LOOK_SPEED = 8;

export type PlanaCheekSide = keyof typeof CHEEKS;

/** On the canvas, before `scale`. */
export type PlanaArea = Point & {
  width: number;
  height: number;
};

type PlanaOptions = {
  expression: PlanaExpression;
  reducedMotion: boolean;
  resolution: number;
  scale: number;
};

function randomBlinkGap() {
  return MIN_BLINK_GAP + Math.random() * (MAX_BLINK_GAP - MIN_BLINK_GAP);
}

function getLookTarget({ x, y }: Point): Point {
  const distance = Math.hypot(x, y);

  if (distance === 0) {
    return {
      x: 0,
      y: 0,
    };
  }

  const reach = LOOK_RANGE * Math.min(1, distance / LOOK_DISTANCE);

  return {
    x: (x / distance) * reach,
    y: (y / distance) * reach,
  };
}

function getCheekArea(mouth: Point, side: PlanaCheekSide): PlanaArea {
  return {
    x: mouth.x + CHEEKS[side].x - CHEEK_RADIUS,
    y: mouth.y + CHEEKS[side].y - CHEEK_RADIUS,
    width: CHEEK_RADIUS * 2,
    height: CHEEK_RADIUS * 2,
  };
}

export class Plana {
  private renderer: SpineRenderer;
  private canvas: HTMLCanvasElement;

  /** The one asked for; a pat shows others for a while. */
  private expression: PlanaExpression;
  private shownExpression: PlanaExpression = "idle";

  private reducedMotion: boolean;

  private touchPoint: Point | null = null;
  private touchRest = 0;

  private lookPoint: ReturnType<SpineRenderer["findBone"]> = null;

  private lookRest: Point = {
    x: 0,
    y: 0,
  };

  private look: Point = {
    x: 0,
    y: 0,
  };

  private lookTarget: Point = {
    x: 0,
    y: 0,
  };

  private blinkIn = randomBlinkGap();

  /** Seconds since the pat started, `null` when there's none. */
  private patTime: number | null = null;
  private patStartedAt = 0;

  private cheeks: Record<PlanaCheekSide, PlanaCheek> = {
    left: new PlanaCheek(-1),
    right: new PlanaCheek(1),
  };

  /** Seconds since the pinch started, `null` when there's none. */
  private pinchTime: number | null = null;

  private headBone: ReturnType<SpineRenderer["findBone"]> = null;

  private shaking: Animation | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    { expression, reducedMotion, resolution, scale }: PlanaOptions,
  ) {
    this.canvas = canvas;
    this.expression = expression;
    this.reducedMotion = reducedMotion;

    this.renderer = new SpineRenderer({
      canvas,
      width: PLANA_WIDTH,
      height: PLANA_HEIGHT,
      resolution,
      scale,
      onUpdate: (elapsed) => this.update(elapsed),
    });
  }

  /** Resolves to what can be touched, or `null` if she was destroyed first. */
  async load() {
    const loaded = await this.renderer.load(FILES, PLACEMENT);

    if (!loaded) {
      return null;
    }

    this.touchPoint = this.renderer.findBone("Touch_Point");
    this.touchRest = this.touchPoint?.y ?? 0;

    this.lookPoint = this.renderer.findBone("Touch_Eye");

    if (this.lookPoint) {
      this.lookRest = {
        x: this.lookPoint.x,
        y: this.lookPoint.y,
      };
    }

    this.headBone = this.renderer.findBone("Head_Rot");

    this.playBody();
    this.showExpression(this.expression);

    const mouth = this.renderer.getBonePosition("Mouth_01");
    const head = this.renderer.getBonePosition("Touch_Point");

    if (!head || !mouth) {
      throw new Error("Plana's skeleton has no Touch_Point or Mouth_01 bone");
    }

    this.placeCheek("left", mouth);
    this.placeCheek("right", mouth);

    return {
      head: {
        x: head.x - HEAD.left,
        y: head.y - HEAD.top,
        width: HEAD.left + HEAD.right,
        height: HEAD.top + HEAD.bottom,
      },
      leftCheek: getCheekArea(mouth, "left"),
      rightCheek: getCheekArea(mouth, "right"),
    };
  }

  destroy() {
    this.stopShaking();
    this.renderer.destroy();
  }

  setResolution(resolution: number) {
    this.renderer.setResolution(resolution);
  }

  setScale(scale: number) {
    this.renderer.setScale(scale);
  }

  setReducedMotion(reducedMotion: boolean) {
    if (this.reducedMotion === reducedMotion) {
      return;
    }

    this.reducedMotion = reducedMotion;

    this.stopShaking();
    this.playBody();
    this.showExpression(this.shownExpression);

    if (this.patTime !== null && this.patTime >= HEART_HALO_AFTER) {
      this.playHeartHalo();
    }
  }

  setExpression(expression: PlanaExpression) {
    if (this.expression === expression) {
      return;
    }

    this.expression = expression;

    if (this.pinchTime !== null) {
      return;
    }

    this.endPat();
    this.changeFace(expression);
  }

  /** Makes her look towards an offset from her head, `null` for ahead. */
  lookTowards(offset: Point | null) {
    this.lookTarget = getLookTarget(
      offset ?? {
        x: 0,
        y: 0,
      },
    );
  }

  startPat() {
    if (this.patTime !== null || this.pinchTime !== null) {
      return;
    }

    this.patTime = 0;
    this.patStartedAt = performance.now();

    this.showExpression("idle");
    this.renderer.stopAnimation(TRACKS.blink);
    this.renderer.playAnimation(TRACKS.patMotion, "Pat_01_M");
    this.renderer.playAnimation(TRACKS.patFace, "Pat_01_A");
  }

  // The bone's y runs across her head, so that's what rubbing sideways moves.
  rub(movement: number) {
    if (!this.touchPoint || this.patTime === null) {
      return;
    }

    this.touchPoint.y = clamp(
      this.touchPoint.y - Math.sign(movement) * PAT_STEP,
      this.touchRest - PAT_RANGE,
      this.touchRest + PAT_RANGE,
    );
  }

  endPat() {
    if (this.patTime === null) {
      return;
    }

    this.patTime = null;
    this.stopShaking();

    if (this.shownExpression === "idle") {
      this.renderer.playAnimation(TRACKS.patMotion, "PatEnd_01_M");
      this.renderer.playAnimation(TRACKS.patFace, "PatEnd_01_A");
    }

    this.renderer.queueStop(TRACKS.patMotion, {
      mix: PAT_MIX_DURATION,
    });

    this.renderer.queueStop(TRACKS.patFace, {
      mix: PAT_MIX_DURATION,
    });

    this.renderer.stopAnimation(TRACKS.halo);
    this.showExpression(this.expression);
  }

  startPinch(side: PlanaCheekSide, point: Point) {
    const fingers = this.renderer.toSkeleton(point);

    if (!this.headBone || !fingers || this.patTime !== null) {
      return;
    }

    this.renderer.setDeformation({
      slots: CHEEK_SLOTS,
      maxEdge: CHEEK_MAX_EDGE,
      deform: (vertices) => this.deformCheeks(vertices),
    });

    this.cheeks[side].pinch(fingers, this.headBone.matrix);

    if (this.pinchTime === null) {
      this.pinchTime = 0;
      this.changeFace("worried");
    }

    if (this.cheeks.left.isPinched && this.cheeks.right.isPinched) {
      this.embarrass();
    }
  }

  startKeyPinch(side: PlanaCheekSide) {
    const mouth = this.renderer.getBonePosition("Mouth_01");

    if (!mouth) {
      return;
    }

    const point = {
      x: mouth.x + CHEEKS[side].x,
      y: mouth.y + CHEEKS[side].y,
    };

    this.startPinch(side, point);

    this.pullCheek(side, {
      x: point.x + KEY_PULL[side].x,
      y: point.y + KEY_PULL[side].y,
    });
  }

  pullCheek(side: PlanaCheekSide, point: Point) {
    const fingers = this.renderer.toSkeleton(point);

    if (fingers) {
      this.cheeks[side].moveTo(fingers);
    }
  }

  endPinch(side: PlanaCheekSide) {
    if (!this.cheeks[side].isPinched) {
      return;
    }

    this.cheeks[side].release();

    if (this.cheeks.left.isPinched || this.cheeks.right.isPinched) {
      return;
    }

    this.pinchTime = null;
    this.stopShaking();
    this.changeFace(this.expression);
  }

  private placeCheek(side: PlanaCheekSide, mouth: Point) {
    const center = this.renderer.toSkeleton({
      x: mouth.x + CHEEKS[side].x,
      y: mouth.y + CHEEKS[side].y,
    });

    if (this.headBone && center) {
      this.cheeks[side].place(center, this.headBone.matrix);
    }
  }

  private update(elapsed: number) {
    this.updatePat();
    this.updatePinch(elapsed);
    this.returnHead(elapsed);
    this.updateLook(elapsed);
    this.updateBlinking(elapsed);
  }

  private updatePat() {
    if (this.patTime === null) {
      return;
    }

    const before = this.patTime;
    const now = (performance.now() - this.patStartedAt) / 1000;

    this.patTime = now;

    if (before < HEART_HALO_AFTER && now >= HEART_HALO_AFTER) {
      this.playHeartHalo();
    }

    if (before < EMBARRASSED_AFTER && now >= EMBARRASSED_AFTER) {
      this.showExpression("embarrassed");
      this.renderer.stopAnimation(TRACKS.patFace);
      this.shake();
    }
  }

  private returnHead(elapsed: number) {
    if (!this.touchPoint || this.patTime !== null) {
      return;
    }

    const step = PAT_RETURN_SPEED * elapsed;

    this.touchPoint.y += clamp(this.touchRest - this.touchPoint.y, -step, step);
  }

  private updatePinch(elapsed: number) {
    if (this.headBone) {
      const { matrix } = this.headBone;

      this.cheeks.left.update(elapsed, matrix, !this.reducedMotion);
      this.cheeks.right.update(elapsed, matrix, !this.reducedMotion);
    }

    if (this.pinchTime === null) {
      return;
    }

    this.pinchTime += elapsed;

    if (this.pinchTime >= PINCH_EMBARRASSED_AFTER) {
      this.embarrass();
    }
  }

  private embarrass() {
    if (this.shownExpression === "embarrassed") {
      return;
    }

    this.showExpression("embarrassed");
    this.shake();
  }

  private getPull(): Point {
    const { left, right } = this.cheeks;

    return {
      x: left.pull.x + right.pull.x,
      y: left.pull.y + right.pull.y,
    };
  }

  private deformCheeks(vertices: Float32Array) {
    if (!this.headBone) {
      return;
    }

    this.cheeks.left.deform(vertices, this.headBone.matrix);
    this.cheeks.right.deform(vertices, this.headBone.matrix);
  }

  private updateLook(elapsed: number) {
    const bone = this.lookPoint;

    if (!bone?.parent) {
      return;
    }

    const looksAhead = this.reducedMotion || this.patTime !== null;
    const pull = this.getPull();
    const targetX = looksAhead ? 0 : this.lookTarget.x + pull.x * PULL_LOOK;
    const targetY = looksAhead ? 0 : this.lookTarget.y + pull.y * PULL_LOOK;
    const easing = 1 - Math.exp(-LOOK_SPEED * elapsed);

    this.look.x += (targetX - this.look.x) * easing;
    this.look.y += (targetY - this.look.y) * easing;

    // The bone moves along its tilted parent, the target along the screen.
    const { a, b, c, d } = bone.parent.matrix;
    const determinant = a * d - b * c;

    bone.x =
      this.lookRest.x + (d * this.look.x - c * this.look.y) / determinant;

    bone.y =
      this.lookRest.y + (a * this.look.y - b * this.look.x) / determinant;
  }

  private updateBlinking(elapsed: number) {
    if (
      this.reducedMotion ||
      this.patTime !== null ||
      CLOSED_EYE_EXPRESSIONS.has(this.shownExpression)
    ) {
      return;
    }

    this.blinkIn -= elapsed;

    if (this.blinkIn <= 0) {
      this.blink();
    }
  }

  private blink(from = 0) {
    this.blinkIn = randomBlinkGap();

    const entry = this.renderer.playAnimation(TRACKS.blink, "Eye_Close_01");

    if (!entry) {
      return;
    }

    entry.trackTime = from;

    // The animation opens the eyes into the idle face, so other expressions
    // only get the part with closed eyes.
    if (this.shownExpression !== "idle") {
      entry.animationEnd = BLINK_OPEN_AT;
    }

    this.renderer.queueStop(TRACKS.blink);
  }

  private playHeartHalo() {
    this.playLoop(TRACKS.halo, "Dev_Halo_love");
  }

  private playBody() {
    this.playLoop(TRACKS.body, EXPRESSION_ANIMATIONS.idle);
  }

  private changeFace(expression: PlanaExpression) {
    this.showExpression(expression);

    // Changing the face behind closed eyes hides the cut.
    if (!this.reducedMotion) {
      this.blink(BLINK_CLOSED_AT);
    }
  }

  private showExpression(expression: PlanaExpression) {
    this.shownExpression = expression;

    if (expression === "idle") {
      this.renderer.stopAnimation(TRACKS.expression);

      return;
    }

    this.playLoop(TRACKS.expression, EXPRESSION_ANIMATIONS[expression]);
  }

  /** Holds the first frame instead for people who prefer less motion. */
  private playLoop(track: number, animation: string) {
    const entry = this.renderer.playAnimation(track, animation, true);

    if (entry && this.reducedMotion) {
      entry.timeScale = 0;
    }
  }

  private shake() {
    if (this.reducedMotion) {
      return;
    }

    this.shaking = this.canvas.animate(SHAKE_KEYFRAMES, SHAKE_TIMING);
  }

  private stopShaking() {
    this.shaking?.cancel();
    this.shaking = null;
  }
}
