import { MathUtils, PerspectiveCamera, Vector2 } from "three";
import type { Bystander } from "@/lib/cafe-studio/cafe-visit";
import {
  CARRY_MARGIN,
  CELL,
  floorCell,
  ROOM,
  WALL,
} from "@/lib/cafe-studio/room-space";
import { STICK_RADIUS_PX, type Stick } from "@/lib/cafe-studio/stick";
import type { Cell, WalkGrid } from "@/lib/cafe-studio/walk-grid";
import { type HeldAt, headingTo } from "@/lib/cafe-studio/walker";

const FIELD_OF_VIEW = 62;

const EYE_HEIGHT = 0.82;

const RADIUS = 0.2;
const WALK_SPEED = 1.2;
const RUN_SPEED = 2.24;
const GRIP = 12;

const FLY_SPEED = 2.4;
const FAST_FLY_SPEED = 5;

const FLY_MARGIN = ROOM;

const LANDING_RATE = 8;

const MAX_STEP = 0.05;
const COLLISION_PASSES = 4;
const MIN_STUDENT_DISTANCE = 0.3;

const MOUSE_SPEED = 0.0022;
const DRAG_SPEED = 0.0035;
const TOUCH_SPEED = 0.005;
const DOUBLE_TAP_MS = 300;
const KEY_TURN_SPEED = 2;
const MAX_PITCH = 1.45;

/** Browsers sometimes report one huge jump right after locking the pointer. */
const MAX_JUMP = 300;

const STICK_RUN = 0.97;
const TAP_DISTANCE = 8;

const PAT_REACH = 1.15;
const PAT_REACH_BESIDE = 0.55;
const PAT_ANGLE = 0.85;
const PAT_KEY = "KeyE";
const CARRY_KEY = "KeyF";
const NOCLIP_KEY = "KeyV";

const CARRY_DISTANCE = 1.25;
const CARRY_HEIGHT = 0.2;

const START: Cell = {
  x: 12,
  y: 12,
};

const KEYS: Record<string, Action> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  KeyD: "right",
  ArrowLeft: "turnLeft",
  ArrowRight: "turnRight",
  Space: "up",
  KeyC: "down",
  ShiftLeft: "run",
  ShiftRight: "run",
};

type Action =
  | "forward"
  | "back"
  | "left"
  | "right"
  | "turnLeft"
  | "turnRight"
  | "up"
  | "down"
  | "run";

type Finger = {
  use: "look" | "move";
  startX: number;
  startY: number;
  x: number;
  y: number;
};

export type Reach = Pick<Bystander, "characterId" | "canBePatted">;

type FirstPersonRoom = {
  grid: WalkGrid;
  bystanders: Bystander[];
};

export type FirstPersonCallbacks = {
  onStick?: (stick: Stick | null) => void;
  onReach?: (reach: Reach | null) => void;
  onHold?: (characterId: number | null) => void;
  onNoclip?: (isOn: boolean) => void;
};

type FirstPersonOptions = FirstPersonCallbacks & {
  canvas: HTMLCanvasElement;
  room: () => FirstPersonRoom;
  onPat: (characterId: number) => void;
  onPickUp: (characterId: number) => boolean;
  onCarry: (characterId: number, at: HeldAt) => boolean;
  onSetDown: (characterId: number) => void;
  onTap: (clientX: number, clientY: number) => void;
};

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    target.closest(
      "input, textarea, select, [contenteditable], [role=dialog], [role=menu], [role=slider]",
    )
  );
}

function isControl(target: EventTarget | null) {
  return target instanceof HTMLElement && target.closest("button, a") !== null;
}

export class FirstPerson {
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 60);

  /** On the floor: `y` is the room's z. */
  private readonly at = new Vector2();
  private readonly velocity = new Vector2();
  private readonly push = new Vector2();
  private readonly held = new Set<Action>();
  private readonly fingers = new Map<number, Finger>();
  private readonly abort = new AbortController();

  private height = EYE_HEIGHT;
  private climb = 0;

  private isNoclip = false;
  private yaw = 0;
  private pitch = -0.14;
  private forwardPressedAt = Number.NEGATIVE_INFINITY;

  private isSprinting = false;

  private grid: WalkGrid | null = null;
  private cell: Cell | null = null;
  private reach: Reach | null = null;
  private carried: number | null = null;

  constructor(private readonly options: FirstPersonOptions) {
    this.camera.rotation.order = "YXZ";
    this.start();
    this.listen();

    options.canvas.focus({
      preventScroll: true,
    });
  }

  advance(delta: number) {
    this.move(delta);
    this.place();
    this.findReach();
    this.carry();
  }

  pat() {
    if (this.carried !== null) {
      this.setDown();
    } else if (this.reach?.canBePatted) {
      this.options.onPat(this.reach.characterId);
    }
  }

  toggleCarry() {
    if (this.carried !== null) {
      this.setDown();
    } else if (this.reach && this.options.onPickUp(this.reach.characterId)) {
      this.hold(this.reach.characterId);
      this.findReach();
    }
  }

  toggleNoclip() {
    if (this.isNoclip) {
      this.land();
    } else {
      this.takeOff();
    }
  }

  dispose() {
    this.abort.abort();
    this.setDown();
    this.options.room().grid.leave(this);
    this.options.onStick?.(null);
    this.options.onReach?.(null);
    this.options.onNoclip?.(false);

    if (this.isLocked) {
      document.exitPointerLock();
    }
  }

  private carry() {
    if (this.carried === null) {
      return;
    }

    const x = -Math.sin(this.yaw);
    const z = -Math.cos(this.yaw);

    const isHeld = this.options.onCarry(this.carried, {
      x: MathUtils.clamp(
        this.at.x + x * CARRY_DISTANCE,
        CARRY_MARGIN,
        ROOM - CARRY_MARGIN,
      ),
      z: MathUtils.clamp(
        this.at.y + z * CARRY_DISTANCE,
        CARRY_MARGIN - ROOM,
        -CARRY_MARGIN,
      ),
      height: Math.max(0, this.height - EYE_HEIGHT) + CARRY_HEIGHT,
      heading: headingTo(-x, -z),
    });

    if (!isHeld) {
      this.hold(null);
    }
  }

  private hold(characterId: number | null) {
    this.carried = characterId;
    this.options.onHold?.(characterId);
  }

  private setDown() {
    if (this.carried !== null) {
      this.options.onSetDown(this.carried);
      this.hold(null);
    }
  }

  private get isLocked() {
    return document.pointerLockElement === this.options.canvas;
  }

  private start() {
    if (!this.standNear(START)) {
      this.takeOff();
    }

    this.yaw = Math.atan2(this.at.x - ROOM / 3, this.at.y + ROOM / 3);

    this.place();
  }

  private standNear(target: Cell) {
    const area = this.options.room().grid.largestArea();

    const [nearest] = area.sort(
      (a, b) =>
        Math.hypot(a.x - target.x, a.y - target.y) -
        Math.hypot(b.x - target.x, b.y - target.y),
    );

    const { x, y } = nearest ?? target;

    this.at.set((x + 0.5) * CELL, -(y + 0.5) * CELL);

    return nearest !== undefined;
  }

  private takeOff() {
    this.leaveGrid();
    this.setNoclip(true);
  }

  private setNoclip(isOn: boolean) {
    this.isNoclip = isOn;
    this.climb = 0;
    this.options.onNoclip?.(isOn);
  }

  private land() {
    const { grid, bystanders } = this.options.room();

    const isOutside =
      this.at.x < RADIUS ||
      this.at.x > ROOM - RADIUS ||
      this.at.y > -RADIUS ||
      this.at.y < RADIUS - ROOM;

    const isBlocked = isOutside || this.isStuck(grid.solid, bystanders);
    const hasSpace = !isBlocked || this.standNear(this.currentCell);

    this.velocity.set(0, 0);
    this.setNoclip(!hasSpace);
  }

  private get currentCell(): Cell {
    return floorCell(this.at.x, this.at.y);
  }

  private place() {
    this.camera.position.set(this.at.x, this.height, this.at.y);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.camera.updateMatrixWorld();
  }

  private look(x: number, y: number, speed: number) {
    this.yaw -= x * speed;

    this.pitch = MathUtils.clamp(this.pitch - y * speed, -MAX_PITCH, MAX_PITCH);
  }

  private listen() {
    const { canvas } = this.options;

    const options = {
      signal: this.abort.signal,
    };

    window.addEventListener("keydown", (e) => this.onKeyDown(e), options);
    window.addEventListener("keyup", (e) => this.onKeyUp(e), options);
    window.addEventListener("blur", () => this.release(), options);

    document.addEventListener(
      "visibilitychange",
      () => this.release(),
      options,
    );

    document.addEventListener(
      "pointerlockchange",
      () => this.release(),
      options,
    );

    canvas.addEventListener("pointerdown", (e) => this.onDown(e), options);
    canvas.addEventListener("pointermove", (e) => this.onMove(e), options);
    canvas.addEventListener("pointerup", (e) => this.onUp(e), options);
    canvas.addEventListener("pointercancel", (e) => this.onUp(e), options);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), options);
  }

  private release() {
    this.held.clear();
    this.isSprinting = false;
    this.fingers.clear();
    this.push.set(0, 0);
    this.options.onStick?.(null);
  }

  private onKeyDown(event: KeyboardEvent) {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      isTyping(event.target)
    ) {
      return;
    }

    if (event.code === PAT_KEY && !event.repeat) {
      this.pat();
    }

    if (event.code === CARRY_KEY && !event.repeat) {
      this.toggleCarry();
    }

    if (event.code === NOCLIP_KEY && !event.repeat) {
      this.toggleNoclip();
    }

    if (event.code === "Space" && isControl(event.target)) {
      return;
    }

    const action = KEYS[event.code];

    if (action === "forward" && !event.repeat) {
      this.isSprinting =
        event.timeStamp - this.forwardPressedAt < DOUBLE_TAP_MS;

      this.forwardPressedAt = event.timeStamp;
    }

    if (action) {
      this.held.add(action);
      event.preventDefault();
    }
  }

  private onKeyUp(event: KeyboardEvent) {
    const action = KEYS[event.code];

    if (action === "forward") {
      this.isSprinting = false;
    }

    if (action) {
      this.held.delete(action);
    }
  }

  private onDown(event: PointerEvent) {
    const { canvas } = this.options;

    if (this.isLocked) {
      if (event.button === 0) {
        this.pat();
      }

      return;
    }

    const box = canvas.getBoundingClientRect();
    const isTouch = event.pointerType !== "mouse";

    const isMoving = [
      ...this.fingers.values(),
    ].some(({ use }) => use === "move");

    const use =
      isTouch && !isMoving && event.clientX < box.left + box.width / 2
        ? "move"
        : "look";

    this.fingers.set(event.pointerId, {
      use,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
    });

    canvas.setPointerCapture(event.pointerId);
  }

  private onMove(event: PointerEvent) {
    if (this.isLocked) {
      const { movementX, movementY } = event;

      if (Math.max(Math.abs(movementX), Math.abs(movementY)) < MAX_JUMP) {
        this.look(movementX, movementY, MOUSE_SPEED);
      }

      return;
    }

    const finger = this.fingers.get(event.pointerId);

    if (!finger) {
      return;
    }

    if (finger.use === "look") {
      this.look(
        event.clientX - finger.x,
        event.clientY - finger.y,
        event.pointerType === "mouse" ? DRAG_SPEED : TOUCH_SPEED,
      );

      finger.x = event.clientX;
      finger.y = event.clientY;

      return;
    }

    this.push
      .set(event.clientX - finger.startX, event.clientY - finger.startY)
      .divideScalar(STICK_RADIUS_PX)
      .clampLength(0, 1);

    const box = this.options.canvas.getBoundingClientRect();

    this.options.onStick?.({
      x: finger.startX - box.left,
      y: finger.startY - box.top,
      pushX: this.push.x,
      pushY: this.push.y,
    });
  }

  private onUp(event: PointerEvent) {
    const finger = this.fingers.get(event.pointerId);

    if (!finger) {
      return;
    }

    this.fingers.delete(event.pointerId);

    if (finger.use === "move") {
      this.push.set(0, 0);
      this.options.onStick?.(null);
    }

    const travelled = Math.hypot(
      event.clientX - finger.startX,
      event.clientY - finger.startY,
    );

    if (event.type !== "pointerup" || travelled > TAP_DISTANCE) {
      return;
    }

    if (event.pointerType === "mouse") {
      void this.lock();
    } else if (this.carried === null) {
      this.options.onTap(event.clientX, event.clientY);
    }
  }

  private async lock() {
    try {
      // Missing on iOS, and older browsers don't return a promise
      await this.options.canvas.requestPointerLock?.();
    } catch {
      return;
    }

    if (this.abort.signal.aborted && this.isLocked) {
      document.exitPointerLock();
    }
  }

  private axis(positive: Action, negative: Action) {
    return Number(this.held.has(positive)) - Number(this.held.has(negative));
  }

  private speed(isRunning: boolean) {
    if (this.isNoclip) {
      return isRunning ? FAST_FLY_SPEED : FLY_SPEED;
    }

    return isRunning ? RUN_SPEED : WALK_SPEED;
  }

  private move(delta: number) {
    this.yaw += this.axis("turnLeft", "turnRight") * KEY_TURN_SPEED * delta;

    const isRunning =
      this.isSprinting ||
      this.held.has("run") ||
      this.push.length() > STICK_RUN;

    const wish = new Vector2(
      this.axis("right", "left") + this.push.x,
      this.axis("forward", "back") - this.push.y,
    )
      .clampLength(0, 1)
      .multiplyScalar(this.speed(isRunning));

    if (this.isNoclip) {
      this.fly(wish, this.speed(isRunning), delta);
    } else {
      this.walk(wish, delta);
    }
  }

  /** `wish` is relative to the camera: to the right and forward. */
  private accelerate(wish: Vector2, delta: number) {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);

    this.velocity.lerp(
      new Vector2(wish.x * cos - wish.y * sin, -wish.x * sin - wish.y * cos),
      1 - Math.exp(-GRIP * delta),
    );
  }

  private fly(wish: Vector2, speed: number, delta: number) {
    const climb =
      wish.y * Math.sin(this.pitch) + this.axis("up", "down") * speed;

    wish.y *= Math.cos(this.pitch);
    this.accelerate(wish, delta);
    this.climb = MathUtils.damp(this.climb, climb, GRIP, delta);

    this.at.addScaledVector(this.velocity, delta);
    this.height += this.climb * delta;

    this.at.x = MathUtils.clamp(this.at.x, -FLY_MARGIN, ROOM + FLY_MARGIN);
    this.at.y = MathUtils.clamp(this.at.y, -ROOM - FLY_MARGIN, FLY_MARGIN);
    this.height = MathUtils.clamp(this.height, -FLY_MARGIN, WALL + FLY_MARGIN);
  }

  private walk(wish: Vector2, delta: number) {
    const { grid, bystanders } = this.options.room();

    if (grid !== this.grid) {
      this.enter(grid);

      return;
    }

    this.accelerate(wish, delta);
    this.height = MathUtils.damp(this.height, EYE_HEIGHT, LANDING_RATE, delta);

    const before = this.at.clone();
    const distance = this.velocity.length() * delta;
    const steps = Math.max(1, Math.ceil(distance / MAX_STEP));

    for (let step = 0; step < steps; step++) {
      this.at.addScaledVector(this.velocity, delta / steps);
      this.collide(grid.solid, bystanders);
    }

    // There may be no room between furniture and a student
    if (this.isStuck(grid.solid, bystanders)) {
      this.at.copy(before);
    }

    this.takeCell(grid);
  }

  /** Furniture may be where the camera was. */
  private enter(grid: WalkGrid) {
    this.grid = grid;
    this.cell = null;
    this.land();
  }

  private takeCell(grid: WalkGrid) {
    const cell = this.currentCell;

    if (this.cell?.x === cell.x && this.cell.y === cell.y) {
      return;
    }

    this.leaveGrid();

    if (grid.isFree(cell)) {
      grid.take(cell, this);
      this.cell = cell;
    }
  }

  private leaveGrid() {
    this.options.room().grid.leave(this);
    this.cell = null;
  }

  private pushOut(x: number, z: number, distance: number) {
    const away = new Vector2(this.at.x - x, this.at.y - z);
    const length = away.length();

    if (length >= distance) {
      return;
    }

    if (length < 1e-6) {
      away.set(1, 0);
    }

    this.at.set(x, z).addScaledVector(away.normalize(), distance);
  }

  private collide(solid: Cell[], bystanders: Bystander[]) {
    for (let pass = 0; pass < COLLISION_PASSES; pass++) {
      for (const { position } of bystanders) {
        this.pushOut(position.x, position.z, RADIUS * 2);
      }

      for (const cell of solid) {
        this.leaveCell(cell);
      }

      this.at.x = MathUtils.clamp(this.at.x, RADIUS, ROOM - RADIUS);
      this.at.y = MathUtils.clamp(this.at.y, RADIUS - ROOM, -RADIUS);
    }
  }

  private leaveCell(cell: Cell) {
    const left = cell.x * CELL;
    const right = left + CELL;
    const near = -cell.y * CELL;
    const far = near - CELL;
    const { x, y } = this.at;

    if (x <= left || x >= right || y <= far || y >= near) {
      this.pushOut(
        MathUtils.clamp(x, left, right),
        MathUtils.clamp(y, far, near),
        RADIUS,
      );

      return;
    }

    const sides = [
      x - left,
      right - x,
      y - far,
      near - y,
    ];

    const closest = sides.indexOf(Math.min(...sides));

    if (closest < 2) {
      this.at.x = closest === 0 ? left - RADIUS : right + RADIUS;
    } else {
      this.at.y = closest === 2 ? far - RADIUS : near + RADIUS;
    }
  }

  private isStuck(solid: Cell[], bystanders: Bystander[]) {
    const { x, y } = this.at;

    return (
      solid.some(
        (cell) =>
          x > cell.x * CELL &&
          x < (cell.x + 1) * CELL &&
          -y > cell.y * CELL &&
          -y < (cell.y + 1) * CELL,
      ) ||
      bystanders.some(
        ({ position }) =>
          Math.hypot(position.x - x, position.z - y) < MIN_STUDENT_DISTANCE,
      )
    );
  }

  private findReach() {
    const [best] = this.options
      .room()
      .bystanders.filter(({ canBePickedUp }) => canBePickedUp)
      .map(({ characterId, position, canBePatted }) => {
        const x = position.x - this.at.x;
        const z = position.z - this.at.y;
        const turn = Math.atan2(-x, -z) - this.yaw;

        return {
          characterId,
          canBePatted,
          distance: Math.hypot(x, z, this.height - EYE_HEIGHT),
          angle: Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))),
        };
      })
      .filter(
        ({ distance, angle }) =>
          (distance < PAT_REACH && angle < PAT_ANGLE) ||
          (distance < PAT_REACH_BESIDE && angle < PAT_ANGLE * 2),
      )
      .sort((a, b) => a.distance + a.angle - (b.distance + b.angle));

    const reach = this.carried === null && best ? best : null;

    if (
      reach?.characterId !== this.reach?.characterId ||
      reach?.canBePatted !== this.reach?.canBePatted
    ) {
      this.reach = reach;
      this.options.onReach?.(reach);
    }
  }
}
