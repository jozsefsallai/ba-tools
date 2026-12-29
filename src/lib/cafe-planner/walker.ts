import { MathUtils, type Vector3 } from "three";
import type { RigMotion } from "@/lib/cafe-planner/rig";
import type { RigActor } from "@/lib/cafe-planner/rig-actor";
import { CELL } from "@/lib/cafe-planner/room-space";
import type { Cell, WalkGrid } from "@/lib/cafe-planner/walk-grid";

const TURN_RATE = 7;
const MIN_DISTANCE = 4;
const RETRY_SECONDS = 1;
const LINGER_SECONDS = 1;

// A few models have walks that say nothing about their speed
const MIN_SPEED = 0.2;
const USUAL_SPEED = 0.5;

const FOLLOW_RATE = 14;

const GRAVITY = 9;

const REST_SECONDS = {
  min: 2,
  max: 6,
};

export type WalkerMotions = Record<
  "idle" | "walk" | "headpat" | "pickup",
  RigMotion
>;

type Headpat = {
  heading: number;
  secondsLeft: number;
  isReacting: boolean;
};

export type HeldAt = {
  x: number;
  z: number;
  /** From the floor to their feet. */
  height: number;
  heading: number;
};

type Lift = {
  /** In cells. */
  x: number;
  y: number;
  height: number;
  heading: number;
  isHeld: boolean;
  fallSpeed: number;
};

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/** Students look along -z. */
export function headingTo(x: number, z: number) {
  return Math.atan2(-x, -z);
}

export class Walker {
  private x: number;
  private y: number;
  private heading = Math.random() * 2 * Math.PI;
  private path: Cell[] = [];
  private restSeconds = randomBetween(0, REST_SECONDS.min);
  private headpat: Headpat | null = null;
  private lift: Lift | null = null;
  private height = 0;

  constructor(
    private readonly actor: RigActor,
    private readonly motions: WalkerMotions,
    private grid: WalkGrid,
    private cell: Cell,
    private readonly wanders: () => boolean,
  ) {
    this.x = cell.x;
    this.y = cell.y;
    grid.take(cell, this);
    this.play("idle", false);
    this.place();
  }

  get isReacting() {
    return this.headpat?.isReacting === true;
  }

  get isInTheAir() {
    return this.lift !== null;
  }

  get landing(): Cell | null {
    if (!this.lift?.isHeld) {
      return null;
    }

    return this.grid.closest(this.lift, this);
  }

  /** Returns false when there's something else in their place now. */
  enter(grid: WalkGrid) {
    if (this.lift?.isHeld) {
      this.grid = grid;

      return true;
    }

    if (!grid.isFree(this.cell, this)) {
      return false;
    }

    this.grid = grid;
    this.grid.take(this.cell, this);

    const [next] = this.path;

    if (next && grid.isFree(next, this)) {
      grid.take(next, this);
    }

    return true;
  }

  leave() {
    this.grid.leave(this);
  }

  pat(from: Vector3) {
    if (this.isReacting) {
      return false;
    }

    const { x, z } = this.actor.root.position;

    this.headpat = {
      heading: headingTo(from.x - x, from.z - z),
      secondsLeft: this.motions.headpat.clip.duration,
      isReacting: true,
    };

    this.actor.play(this.motions.headpat, {
      once: true,
    });

    return true;
  }

  pickUp() {
    this.grid.leave(this);
    this.path = [];
    this.headpat = null;

    this.lift = {
      x: this.x,
      y: this.y,
      height: this.height,
      heading: this.heading,
      isHeld: true,
      fallSpeed: 0,
    };

    this.play("pickup");
  }

  carry({ x, z, height, heading }: HeldAt) {
    if (!this.lift?.isHeld) {
      return false;
    }

    this.lift.x = x / CELL - 0.5;
    this.lift.y = -z / CELL - 0.5;
    this.lift.height = height;
    this.lift.heading = heading;

    return true;
  }

  /** Returns false when there's no space left for them. */
  setDown(isBack = false) {
    if (!this.lift?.isHeld) {
      return true;
    }

    const cell = this.grid.closest(isBack ? this.cell : this.lift, this);

    if (!cell) {
      return false;
    }

    this.cell = cell;
    this.grid.take(cell, this);
    this.lift.isHeld = false;
    this.lift.x = cell.x;
    this.lift.y = cell.y;

    return true;
  }

  update(delta: number) {
    if (this.lift) {
      this.hang(this.lift, delta);
    } else if (this.headpat) {
      this.react(this.headpat, delta);
    } else if (this.path.length > 0) {
      this.walk(this.path[0], delta);
    } else {
      this.rest(delta);
    }

    this.place();
    this.actor.update(delta);
  }

  private play(motion: keyof WalkerMotions, fade = true) {
    this.actor.play(this.motions[motion], {
      fade,
    });
  }

  private place() {
    this.actor.root.position.set(
      (this.x + 0.5) * CELL,
      this.height,
      -(this.y + 0.5) * CELL,
    );

    this.actor.root.rotation.y = this.heading;
  }

  private turn(heading: number, delta: number) {
    const difference = heading - this.heading;
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));

    this.heading += turn * Math.min(1, TURN_RATE * delta);
  }

  private hang(lift: Lift, delta: number) {
    this.x = MathUtils.damp(this.x, lift.x, FOLLOW_RATE, delta);
    this.y = MathUtils.damp(this.y, lift.y, FOLLOW_RATE, delta);
    this.turn(lift.heading, delta);

    if (lift.isHeld) {
      this.height = MathUtils.damp(
        this.height,
        lift.height,
        FOLLOW_RATE,
        delta,
      );

      return;
    }

    lift.fallSpeed += GRAVITY * delta;
    this.height -= lift.fallSpeed * delta;

    if (this.height <= 0) {
      this.height = 0;
      this.x = lift.x;
      this.y = lift.y;
      this.lift = null;
      this.stop(randomBetween(REST_SECONDS.min, REST_SECONDS.max));
    }
  }

  private react(headpat: Headpat, delta: number) {
    this.turn(headpat.heading, delta);
    headpat.secondsLeft -= delta;

    if (headpat.secondsLeft > 0) {
      return;
    }

    if (headpat.isReacting) {
      headpat.isReacting = false;
      headpat.secondsLeft = LINGER_SECONDS;
      this.play("idle");

      return;
    }

    this.headpat = null;

    if (this.path.length > 0) {
      this.play("walk");
    }
  }

  private rest(delta: number) {
    this.restSeconds -= delta;

    if (this.restSeconds > 0 || !this.wanders()) {
      return;
    }

    const area = this.grid.areaAround(this.cell, this);

    const far = area.filter(
      ({ x, y }) => Math.hypot(x - this.x, y - this.y) >= MIN_DISTANCE,
    );

    const targets = far.length > 0 ? far : area;
    const target = targets[Math.floor(Math.random() * targets.length)];

    this.path = this.grid.path(this.cell, target, this) ?? [];

    if (this.path.length > 0) {
      this.play("walk");
    } else {
      this.restSeconds = RETRY_SECONDS;
    }
  }

  private stop(seconds: number) {
    this.path = [];
    this.restSeconds = seconds;
    this.play("idle");
  }

  private turnBack(isBetweenCells: boolean) {
    if (isBetweenCells) {
      this.path = [
        this.cell,
      ];
    } else {
      this.stop(randomBetween(RETRY_SECONDS / 2, RETRY_SECONDS * 2));
    }
  }

  private walk(next: Cell, delta: number) {
    const isBetweenCells = this.x !== this.cell.x || this.y !== this.cell.y;

    const isFree = isBetweenCells
      ? this.grid.isFree(next, this)
      : this.grid.canStep(this.cell, next, this);

    if (!isFree) {
      this.turnBack(isBetweenCells);

      return;
    }

    this.grid.take(next, this);

    const measured = this.actor.rig.header.student?.speed ?? 0;
    const speed = measured < MIN_SPEED ? USUAL_SPEED : measured;
    const x = next.x - this.x;
    const y = next.y - this.y;
    const left = Math.hypot(x, y);
    const step = (speed * delta) / CELL;

    this.turn(headingTo(x, -y), delta);

    if (step < left) {
      this.x += (x / left) * step;
      this.y += (y / left) * step;

      return;
    }

    this.x = next.x;
    this.y = next.y;
    this.cell = next;
    this.path.shift();
    this.grid.leave(this);
    this.grid.take(next, this);

    if (this.path.length === 0 || !this.wanders()) {
      this.stop(randomBetween(REST_SECONDS.min, REST_SECONDS.max));
    }
  }
}
