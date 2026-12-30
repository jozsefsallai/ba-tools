/**
 * How far the cheek reaches from its middle, in skeleton units. It ends below
 * the eye and before the mouth, which have to stay where they are.
 */
const REACH = {
  side: 62,
  up: 40,
  down: 62,
};

/**
 * How far the skin follows. More than about two thirds of the reach in the same
 * direction would fold it.
 */
const MAX_STRETCH = {
  outward: 24,
  up: 8,
  down: 12,
};

const FOLLOW_SPEED = 30;

const WOBBLE_FREQUENCY = 5;
const WOBBLE_DAMPING = 9;
const SETTLE_SPEED = 20;

/** How much of the wobble is left when it swings into her face. */
const INWARD_WOBBLE = 0.2;

const STILL_STRETCH = 0.2;

export type Point = {
  x: number;
  y: number;
};

type Matrix = {
  a: number;
  b: number;
  c: number;
  d: number;
  tx: number;
  ty: number;
};

function toWorld({ x, y }: Point, { a, b, c, d, tx, ty }: Matrix): Point {
  return {
    x: a * x + c * y + tx,
    y: b * x + d * y + ty,
  };
}

function toLocal({ x, y }: Point, { a, b, c, d, tx, ty }: Matrix): Point {
  const determinant = a * d - b * c;

  return {
    x: (d * (x - tx) - c * (y - ty)) / determinant,
    y: (a * (y - ty) - b * (x - tx)) / determinant,
  };
}

/**
 * Follows closely at first, then resists more and more. Skin can be pulled off
 * a face but not pushed into it, so moving inward does nothing.
 */
function resist({ x, y }: Point, outward: number): Point {
  const pulledX = x * outward > 0 ? x : 0;
  const maxY = y > 0 ? MAX_STRETCH.down : MAX_STRETCH.up;
  const effort = Math.hypot(pulledX / MAX_STRETCH.outward, y / maxY);

  if (effort === 0) {
    return {
      x: 0,
      y: 0,
    };
  }

  const followed = (1 - Math.exp(-effort)) / effort;

  return {
    x: pulledX * followed,
    y: y * followed,
  };
}

function getWobble(time: number) {
  const swing =
    Math.exp(-WOBBLE_DAMPING * time) *
    Math.cos(2 * Math.PI * WOBBLE_FREQUENCY * time);

  return swing < 0 ? swing * INWARD_WOBBLE : swing;
}

/**
 * A cheek that stretches after the fingers and wobbles back when let go. The
 * skeleton has no bones for it, so it moves the vertices of her face instead.
 * Positions are in skeleton units, before the stretch.
 */
export class PlanaCheek {
  /** -1 when away from her face is to the left on the screen, 1 if right. */
  private outward: number;

  /** The middle of the cheek, on the head bone so that it moves along. */
  private center: Point = {
    x: 0,
    y: 0,
  };

  private stretch: Point = {
    x: 0,
    y: 0,
  };

  private fingers: Point | null = null;

  /** From the middle to the fingers when they caught it. */
  private grip: Point = {
    x: 0,
    y: 0,
  };

  private released: Point = {
    x: 0,
    y: 0,
  };

  private releasedFor = 0;

  constructor(outward: number) {
    this.outward = outward;
  }

  get isPinched() {
    return this.fingers !== null;
  }

  get pull(): Point {
    return this.stretch;
  }

  place(center: Point, head: Matrix) {
    this.center = toLocal(center, head);
  }

  pinch(fingers: Point, head: Matrix) {
    const center = toWorld(this.center, head);

    this.grip = {
      x: fingers.x - center.x - this.stretch.x,
      y: fingers.y - center.y - this.stretch.y,
    };

    this.fingers = fingers;
  }

  moveTo(fingers: Point) {
    if (this.fingers) {
      this.fingers = fingers;
    }
  }

  release() {
    this.fingers = null;
    this.released = this.stretch;
    this.releasedFor = 0;
  }

  update(elapsed: number, head: Matrix, wobbles: boolean) {
    if (this.fingers) {
      const center = toWorld(this.center, head);

      const target = resist(
        {
          x: this.fingers.x - this.grip.x - center.x,
          y: this.fingers.y - this.grip.y - center.y,
        },
        this.outward,
      );

      const easing = 1 - Math.exp(-FOLLOW_SPEED * elapsed);

      this.stretch = {
        x: this.stretch.x + (target.x - this.stretch.x) * easing,
        y: this.stretch.y + (target.y - this.stretch.y) * easing,
      };

      return;
    }

    this.releasedFor += elapsed;

    const left = wobbles
      ? getWobble(this.releasedFor)
      : Math.exp(-SETTLE_SPEED * this.releasedFor);

    this.stretch = {
      x: this.released.x * left,
      y: this.released.y * left,
    };
  }

  deform(vertices: Float32Array, head: Matrix) {
    if (this.isStill()) {
      return;
    }

    const center = toWorld(this.center, head);

    for (let i = 0; i < vertices.length; i += 2) {
      const x = vertices[i] - center.x;
      const y = vertices[i + 1] - center.y;
      const reachY = y < 0 ? REACH.up : REACH.down;
      const nearness = 1 - (x / REACH.side) ** 2 - (y / reachY) ** 2;

      if (nearness > 0) {
        vertices[i] += this.stretch.x * nearness * nearness;
        vertices[i + 1] += this.stretch.y * nearness * nearness;
      }
    }
  }

  private isStill() {
    if (this.fingers) {
      return false;
    }

    const { x, y } = this.released;

    return (
      Math.hypot(x, y) * Math.exp(-WOBBLE_DAMPING * this.releasedFor) <
      STILL_STRETCH
    );
  }
}
