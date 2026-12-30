import { clamp } from "@/lib/math";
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

type Point = {
  x: number;
  y: number;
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

  /** Resolves to where her head is, or `null` if she was destroyed first. */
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

    this.playBody();
    this.showExpression(this.expression);

    const head = this.renderer.getBonePosition("Touch_Point");

    if (!head) {
      throw new Error("Plana's skeleton has no Touch_Point bone");
    }

    return {
      x: head.x - HEAD.left,
      y: head.y - HEAD.top,
      width: HEAD.left + HEAD.right,
      height: HEAD.top + HEAD.bottom,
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

    this.endPat();
    this.showExpression(expression);

    // Changing the face behind closed eyes hides the cut.
    if (!this.reducedMotion) {
      this.blink(BLINK_CLOSED_AT);
    }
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
    if (this.patTime !== null) {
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

  private update(elapsed: number) {
    this.updatePat();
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

  private updateLook(elapsed: number) {
    const bone = this.lookPoint;

    if (!bone?.parent) {
      return;
    }

    const looksAhead = this.reducedMotion || this.patTime !== null;
    const targetX = looksAhead ? 0 : this.lookTarget.x;
    const targetY = looksAhead ? 0 : this.lookTarget.y;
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
