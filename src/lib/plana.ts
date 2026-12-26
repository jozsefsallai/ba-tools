import type * as PIXI from "pixi.js-v7";
import { clamp } from "@/lib/math";
import type { PlanaExpression } from "@/lib/plana-expressions";
import { SpineRenderer } from "@/lib/spine";

type SpineBone = {
  x: number;
  y: number;
};

export type PlanaOpts = {
  expression?: PlanaExpression;
  resolution?: number;
};

export class Plana {
  private renderer: SpineRenderer;
  private canvas: HTMLCanvasElement;

  private isPatting = false;
  private destroyed = false;

  private touchPoint: SpineBone | null = null;

  private originalX = 0;
  private originalY = 0;

  private lastTouchX: number | null = null;
  private lastTouchY: number | null = null;

  private scaleModifier = 1;

  private blinkIntervalId: NodeJS.Timeout | number | null = null;
  private heartHaloTimeoutId: NodeJS.Timeout | number | null = null;
  private embarrassedFaceTimeoutId: NodeJS.Timeout | number | null = null;

  private listeners: AbortController | null = null;

  static CANVAS_WIDTH = 500;
  static CANVAS_HEIGHT = 850;

  static HEADPAT_HITBOX = {
    x: 200,
    y: 180,
    dx: 310,
    dy: 220,
  };

  // Set this to true to draw debug info and hitboxes
  private debug = false;

  static HEADPAT_INCREMENT = 2;
  static HEADPAT_CLAMP = 30;
  static BLINK_INTERVAL = 10000;
  static HEART_HALO_TIMEOUT = 6000;
  static EMBARRASSED_FACE_TIMEOUT = 10000;

  private requestedExpression: PlanaExpression = "idle";
  private expression: PlanaExpression = "idle";

  static EXPRESSION_ANIM_MAP: Record<PlanaExpression, string> = {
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

  constructor(canvas: HTMLCanvasElement, opts: PlanaOpts = {}) {
    this.updateScaleModifier();

    this.canvas = canvas;

    if (opts.expression) {
      this.expression = opts.expression;
      this.requestedExpression = opts.expression;
    }

    this.renderer = new SpineRenderer({
      canvas: this.canvas,
      width: this.width,
      height: this.height,
      resolution: opts.resolution,
    });
  }

  private get expressionAnim() {
    return Plana.EXPRESSION_ANIM_MAP[this.expression];
  }

  updateScaleModifier() {
    if (window.innerWidth < 1780) {
      this.scaleModifier = 0.75;
    } else {
      this.scaleModifier = 1;
    }
  }

  async init() {
    await this.renderer.addChara({
      charaId: "NP0035",
      charaName: "Plana",
      startAnim: Plana.EXPRESSION_ANIM_MAP.idle,
    });

    if (this.destroyed) {
      return;
    }

    this.touchPoint = this.renderer.findBone("Touch_Point") as SpineBone | null;

    if (this.touchPoint) {
      this.originalX = this.touchPoint.x;
      this.originalY = this.touchPoint.y;
    }

    this.listeners = new AbortController();

    const options = {
      signal: this.listeners.signal,
    };

    this.canvas.addEventListener(
      "mousedown",
      this.handleMouseDown.bind(this),
      options,
    );

    this.canvas.addEventListener(
      "mousemove",
      this.handleMouseMove.bind(this),
      options,
    );

    document.addEventListener(
      "mouseup",
      this.handleMouseUp.bind(this),
      options,
    );

    this.canvas.addEventListener(
      "touchstart",
      this.handleTouchStart.bind(this),
      options,
    );

    this.canvas.addEventListener(
      "touchmove",
      this.handleTouchMove.bind(this),
      options,
    );

    document.addEventListener(
      "touchend",
      this.handleTouchEnd.bind(this),
      options,
    );

    document.addEventListener(
      "touchcancel",
      this.handleTouchEnd.bind(this),
      options,
    );

    window.addEventListener("resize", this.handleResize.bind(this), options);

    this.refreshExpression();

    this.debugDraw();
  }

  deinit() {
    this.destroyed = true;
    this.renderer.destroy();

    this.listeners?.abort();
    this.listeners = null;

    this.stopBlinking();

    if (this.heartHaloTimeoutId) {
      clearTimeout(this.heartHaloTimeoutId);
    }

    if (this.embarrassedFaceTimeoutId) {
      clearTimeout(this.embarrassedFaceTimeoutId);
    }
  }

  async refreshExpression() {
    this.stopBlinking();

    if (this.expression === "idle") {
      this.renderer.stopAnimation(1);

      this.blinkIntervalId = setInterval(
        this.blink.bind(this),
        Plana.BLINK_INTERVAL,
      );

      return;
    }

    this.renderer.playAnimation(1, this.expressionAnim, true);
  }

  setExpression(expression: PlanaExpression) {
    if (this.requestedExpression === expression) {
      return;
    }

    this.requestedExpression = expression;

    if (this.isPatting) {
      this.unpat();
    }

    this.showExpression(expression);
  }

  private showExpression(expression: PlanaExpression) {
    if (this.expression === expression) {
      return;
    }

    this.expression = expression;
    this.refreshExpression();
  }

  setResolution(resolution: number) {
    this.renderer.setResolution(resolution);
  }

  private get width() {
    return Plana.CANVAS_WIDTH * this.scaleModifier;
  }

  private get height() {
    return Plana.CANVAS_HEIGHT * this.scaleModifier;
  }

  private getHeadpatHitbox() {
    if (this.scaleModifier === 0.75) {
      return {
        x: Plana.HEADPAT_HITBOX.x * this.scaleModifier,
        y: Plana.HEADPAT_HITBOX.y * this.scaleModifier - 40,
        dx: Plana.HEADPAT_HITBOX.dx * this.scaleModifier,
        dy: Plana.HEADPAT_HITBOX.dy * this.scaleModifier - 40,
      };
    }

    return Plana.HEADPAT_HITBOX;
  }

  private isInHeadpatHitbox(x: number, y: number) {
    const hitbox = this.getHeadpatHitbox();

    return x >= hitbox.x && x <= hitbox.dx && y >= hitbox.y && y <= hitbox.dy;
  }

  private handleMouseDown(e: MouseEvent) {
    if (this.isInHeadpatHitbox(e.offsetX, e.offsetY)) {
      this.pat();
    }
  }

  private handleMouseMove(e: MouseEvent) {
    this.rub(e.offsetX, e.movementX);
  }

  private handleMouseUp() {
    this.unpat();
  }

  private getTouchPos(touchEvent: TouchEvent) {
    const rect = this.canvas.getBoundingClientRect();
    const touch = touchEvent.touches[0];

    return {
      x: (touch.clientX - rect.left) / (rect.width / this.width),
      y: (touch.clientY - rect.top) / (rect.height / this.height),
    };
  }

  private handleTouchStart(e: TouchEvent) {
    e.preventDefault();

    const { x, y } = this.getTouchPos(e);

    if (this.isInHeadpatHitbox(x, y)) {
      this.pat();
    }
  }

  private handleTouchMove(e: TouchEvent) {
    e.preventDefault();

    const { x, y } = this.getTouchPos(e);

    if (this.lastTouchX !== null && this.lastTouchY !== null) {
      this.rub(x, x - this.lastTouchX);
    }

    this.lastTouchX = x;
    this.lastTouchY = y;
  }

  private handleTouchEnd() {
    this.unpat();

    this.lastTouchX = null;
    this.lastTouchY = null;
  }

  private handleResize() {
    const previousWidth = this.width;

    this.updateScaleModifier();

    if (this.width === previousWidth) {
      return;
    }

    this.renderer.resize(this.width, this.height);
  }

  private pat() {
    if (this.isPatting) {
      return;
    }

    this.isPatting = true;

    this.showExpression("idle");

    this.renderer.playAnimation(2, "Pat_01_M", false);
    this.renderer.playAnimation(3, "Pat_01_A", false);

    this.canvas.style.cursor = "grab";

    this.heartHaloTimeoutId = setTimeout(() => {
      this.renderer.playAnimation(4, "Dev_Halo_love", true);
    }, Plana.HEART_HALO_TIMEOUT);

    this.embarrassedFaceTimeoutId = setTimeout(() => {
      this.showExpression("embarrassed");
      this.renderer.stopAnimation(3);

      this.canvas.classList.add("embarrassed-shake");

      setTimeout(() => {
        this.canvas.classList.remove("embarrassed-shake");
      }, 300);
    }, Plana.EMBARRASSED_FACE_TIMEOUT);
  }

  private rub(x: number, dx: number) {
    if (!this.touchPoint || !this.isPatting) {
      return;
    }

    if (x >= this.width / 3 && dx > 0) {
      this.touchPoint.y = clamp(
        this.touchPoint.y - Plana.HEADPAT_INCREMENT,
        this.originalY - Plana.HEADPAT_CLAMP,
        this.originalY + Plana.HEADPAT_CLAMP,
      );
    } else if (x < (2 * this.width) / 3 && dx < 0) {
      this.touchPoint.y = clamp(
        this.touchPoint.y + Plana.HEADPAT_INCREMENT,
        this.originalY - Plana.HEADPAT_CLAMP,
        this.originalY + Plana.HEADPAT_CLAMP,
      );
    }
  }

  private unpat() {
    if (!this.isPatting) {
      return;
    }

    this.isPatting = false;

    if (this.expression === "idle") {
      this.renderer.playAnimation(2, "PatEnd_01_M", false);
      this.renderer.playAnimation(3, "PatEnd_01_A", false);
    }

    this.renderer.stopAnimation(2, 0.1);
    this.renderer.stopAnimation(3, 0.1);

    this.canvas.style.cursor = "default";

    if (this.heartHaloTimeoutId) {
      clearTimeout(this.heartHaloTimeoutId);
      this.renderer.stopAnimation(4);
    }

    if (this.embarrassedFaceTimeoutId) {
      clearTimeout(this.embarrassedFaceTimeoutId);
      this.showExpression(this.requestedExpression);
      this.canvas.classList.remove("embarrassed-shake");
    }

    // Eases the head back to where it was before the pat.
    const interval = setInterval(() => {
      if (!this.touchPoint) {
        return clearInterval(interval);
      }

      if (
        Math.abs(this.touchPoint.x - this.originalX) <=
          Plana.HEADPAT_INCREMENT &&
        Math.abs(this.touchPoint.y - this.originalY) <= Plana.HEADPAT_INCREMENT
      ) {
        this.touchPoint.x = this.originalX;
        this.touchPoint.y = this.originalY;
        clearInterval(interval);
      }

      if (this.touchPoint.x < this.originalX) {
        this.touchPoint.x += Plana.HEADPAT_INCREMENT;
      }

      if (this.touchPoint.x > this.originalX) {
        this.touchPoint.x -= Plana.HEADPAT_INCREMENT;
      }

      if (this.touchPoint.y < this.originalY) {
        this.touchPoint.y += Plana.HEADPAT_INCREMENT;
      }

      if (this.touchPoint.y > this.originalY) {
        this.touchPoint.y -= Plana.HEADPAT_INCREMENT;
      }
    }, 10);
  }

  private stopBlinking() {
    if (this.blinkIntervalId) {
      clearInterval(this.blinkIntervalId);
      this.blinkIntervalId = null;
    }
  }

  private blink() {
    if (this.isPatting) {
      return;
    }

    this.renderer.playAnimation(2, "Eye_Close_01", false);
  }

  private renderDebugInfo(debugText: PIXI.Text) {
    if (!this.debug) {
      return;
    }

    const debugInfo = [
      `Touch Point Y: ${this.touchPoint?.y.toFixed(2) ?? "N/A"}`,
      `Expression: ${this.expression}`,
      `Spine Anim: ${this.expressionAnim}`,
      `Is Patting: ${this.isPatting}`,
      `Scale Modifier: ${this.scaleModifier}`,
    ];

    debugText.text = debugInfo.join("\n");

    requestAnimationFrame(() => this.renderDebugInfo(debugText));
  }

  private debugDraw() {
    if (!this.debug) {
      return;
    }

    const headpatHitbox = this.getHeadpatHitbox();

    this.renderer.drawDebugRect(
      headpatHitbox.x,
      headpatHitbox.y,
      headpatHitbox.dx - headpatHitbox.x,
      headpatHitbox.dy - headpatHitbox.y,
      0xff0000,
    );

    const debugText = this.renderer.drawDebugText("init", 30, 80, 0xff0000);

    this.renderDebugInfo(debugText);
  }
}
