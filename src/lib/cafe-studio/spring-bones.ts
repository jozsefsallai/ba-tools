import {
  type Bone,
  MathUtils,
  Matrix4,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";
import type {
  ModelRigHeader,
  SpringChain,
  SpringJoint,
} from "@/lib/game-data/contract";

const STEP_SECONDS = 1 / 60;
const MAX_STEPS = 6;

/** Anything faster is a jump, such as the start of an animation. */
const MAX_JUMP = 0.4;

/** Anything shorter is a part that an animation shrinks away. */
const MIN_LENGTH = 1e-4;

const UP = new Vector3(0, 1, 0);

type Joint = {
  settings: SpringJoint;
  /** Null for ends that aren't bones. */
  bone: Bone | null;
  parent: Joint | null;
  /** Bones that branch don't turn to either of their children. */
  turns: boolean;

  animatedRotation: Quaternion;
  offset: Vector3;

  /** In the room. */
  position: Vector3;
  previous: Vector3;
  animated: Vector3;
  animatedBefore: Vector3;

  /** From its parent, in the animation. */
  length: number;
  wasCollapsed: boolean;
};

type Chain = {
  gravity: number;
  root: Bone;
  joints: Joint[];
  /** What's up in the space of its root, when the model is at rest. */
  restUp: Vector3;
  rootPosition: Vector3;
};

const movement = new Vector3();
const inherited = new Vector3();
const velocity = new Vector3();
const pull = new Vector3();
const goal = new Vector3();
const parentGoal = new Vector3();
const difference = new Vector3();
const from = new Vector3();
const to = new Vector3();
const turn = new Quaternion();
const parentRotation = new Quaternion();
const rotation = new Quaternion();
const rotationOf = new Matrix4();

function createJoints({ joints }: SpringChain, bones: Bone[]) {
  const created: Joint[] = [];

  for (const settings of joints) {
    const parent = settings.parent === null ? null : created[settings.parent];
    const siblings = joints.filter((own) => own.parent === settings.parent);
    const bone = settings.node === null ? null : bones[settings.node];

    created.push({
      settings,
      bone,
      parent,
      turns: parent !== null && siblings.length === 1,
      animatedRotation: bone?.quaternion.clone() ?? new Quaternion(),
      offset: bone?.position.clone() ?? new Vector3(...(settings.end ?? [])),
      position: new Vector3(),
      previous: new Vector3(),
      animated: new Vector3(),
      animatedBefore: new Vector3(),
      length: 0,
      wasCollapsed: false,
    });
  }

  return created;
}

function pointAt(
  matrix: Bone["matrixWorld"],
  offset: Vector3,
  target: Vector3,
) {
  return target.copy(offset).applyMatrix4(matrix);
}

/** A strength per frame of the game, over another number of frames. */
function shareOf(strength: number, frames: number) {
  return 1 - (1 - strength) ** frames;
}

function framesOf(delta: number) {
  return delta / STEP_SECONDS;
}

function stepsOf(delta: number) {
  return MathUtils.clamp(Math.round(framesOf(delta)), 1, MAX_STEPS);
}

/**
 * Lets hair, tails and clothes swing. Every joint is a point with a speed (Verlet integration)
 * that's pulled to where the animation has it, may only get so far from there and always keeps
 * its distance from its parent. The bones then turn to the points.
 *
 * The game does this 60 times a second. Steps here are as long as the screen's frames (or parts of
 * slow ones), so everything that's per frame of the game is scaled by how many of them a step is.
 */
export class SpringBones {
  private readonly chains: Chain[];
  /** How many of the game's frames the last step was. */
  private lastFrames = 1;
  private isReset = true;

  /** The model has to be at rest. */
  constructor(
    private readonly root: Object3D,
    header: Pick<ModelRigHeader, "springs">,
    bones: Bone[],
  ) {
    this.chains = (header.springs ?? []).flatMap((chain) => {
      const joints = createJoints(chain, bones);
      const own = joints[0]?.bone;

      return own
        ? [
            {
              gravity: chain.gravity,
              root: own,
              joints,
              restUp: UP.clone().applyQuaternion(
                own.getWorldQuaternion(new Quaternion()).invert(),
              ),
              rootPosition: new Vector3(),
            },
          ]
        : [];
    });
  }

  /** The next frame starts from the animation's pose, and the bones are at rest until then. */
  reset() {
    this.isReset = true;

    for (const { joints } of this.chains) {
      for (const { bone, animatedRotation } of joints) {
        animatedRotation.copy(bone?.quaternion ?? animatedRotation);
      }
    }
  }

  /** Has to come before the animation, which only writes what changes. */
  restore() {
    for (const { joints } of this.chains) {
      for (const { bone, animatedRotation } of joints) {
        bone?.quaternion.copy(animatedRotation);
      }
    }
  }

  update(delta: number) {
    if (this.chains.length === 0) {
      return;
    }

    this.root.updateWorldMatrix(true, true);

    for (const chain of this.chains) {
      this.readPose(chain);

      movement
        .setFromMatrixPosition(chain.root.matrixWorld)
        .sub(chain.rootPosition);

      chain.rootPosition.setFromMatrixPosition(chain.root.matrixWorld);

      if (this.isReset || movement.length() > MAX_JUMP) {
        this.settle(chain);
      } else {
        this.move(chain, delta);
      }

      this.turnBones(chain);

      for (const joint of chain.joints) {
        joint.animatedBefore.copy(joint.animated);
        joint.wasCollapsed = joint.length < MIN_LENGTH;
      }
    }

    if (delta > 0) {
      this.lastFrames = framesOf(delta) / stepsOf(delta);
    }

    this.isReset = false;
  }

  private readPose({ joints }: Chain) {
    for (const joint of joints) {
      const { bone, parent, animated, offset } = joint;

      if (bone) {
        joint.animatedRotation.copy(bone.quaternion);
        offset.copy(bone.position);
        animated.setFromMatrixPosition(bone.matrixWorld);
      } else if (parent?.bone) {
        pointAt(parent.bone.matrixWorld, offset, animated);
      }

      joint.length = parent?.animated.distanceTo(animated) ?? 0;
    }
  }

  private settle({ joints }: Chain) {
    for (const { position, previous, animated } of joints) {
      position.copy(animated);
      previous.copy(animated);
    }
  }

  private move(chain: Chain, delta: number) {
    // While time stands still, the points only follow the model
    if (delta === 0) {
      for (const { position, previous } of chain.joints) {
        position.add(movement);
        previous.add(movement);
      }

      return;
    }

    const steps = stepsOf(delta);
    const frames = framesOf(delta) / steps;

    this.readGravity(chain);
    movement.divideScalar(steps);

    for (let step = 1; step <= steps; step++) {
      const lastFrames = step === 1 ? this.lastFrames : frames;

      for (const joint of chain.joints) {
        this.moveJoint(joint, frames, lastFrames);
      }

      this.keepLengths(chain, frames, step / steps);
    }
  }

  /** The animated pose already hangs down, so only what the model leans by is left to pull. */
  private readGravity({ root, restUp, gravity }: Chain) {
    from
      .copy(restUp)
      .applyMatrix4(rotationOf.extractRotation(root.matrixWorld));

    pull
      .copy(UP)
      .multiplyScalar(Math.max(0, from.dot(UP)) - 1)
      .multiplyScalar(gravity * STEP_SECONDS ** 2);
  }

  private moveJoint(
    { settings, parent, position, previous }: Joint,
    frames: number,
    lastFrames: number,
  ) {
    // The first one is wherever the animation has it
    if (!parent) {
      return;
    }

    velocity.subVectors(position, previous).divideScalar(lastFrames);
    inherited.copy(movement).multiplyScalar(settings.inertia);
    previous.copy(position).add(inherited);

    position
      .addScaledVector(velocity, (1 - settings.damping) ** frames * frames)
      .add(inherited)
      .addScaledVector(pull, frames ** 2);
  }

  /** `progress` is how much of the animation's own movement in this frame is done. */
  private keepLengths({ joints }: Chain, frames: number, progress: number) {
    for (const joint of joints) {
      const { settings, parent, position, previous, length } = joint;

      goal.lerpVectors(joint.animatedBefore, joint.animated, progress);

      if (!parent) {
        position.copy(goal);

        continue;
      }

      parentGoal.lerpVectors(parent.animatedBefore, parent.animated, progress);
      goal.sub(parentGoal).add(parent.position);

      if (length < MIN_LENGTH || joint.wasCollapsed) {
        position.copy(goal);
        previous.copy(goal);

        continue;
      }

      // The way back also adds to its speed, by as much in a second however long the steps are
      difference
        .subVectors(goal, position)
        .multiplyScalar(shareOf(settings.elasticity, frames));

      position.add(difference);
      previous.addScaledVector(difference, 1 - frames);

      const limit = length * (1 - settings.stiffness) * 2;
      const away = difference.subVectors(goal, position).length();

      if (away > limit) {
        position.addScaledVector(difference, (away - limit) / away);
      }

      const stretched = difference.subVectors(position, parent.position);
      const distance = stretched.length();

      if (distance > 0) {
        position
          .copy(parent.position)
          .addScaledVector(stretched, length / distance);
      }
    }
  }

  private turnBones({ joints }: Chain) {
    for (const { parent, turns, offset, position, length } of joints) {
      const bone = parent?.bone;

      if (!parent || !bone?.parent) {
        continue;
      }

      // Its parent may have turned
      bone.updateWorldMatrix(false, false);

      const isFlat = bone.matrixWorld.determinant() === 0;

      if (!turns || length < MIN_LENGTH || isFlat) {
        continue;
      }

      rotation.setFromRotationMatrix(
        rotationOf.extractRotation(bone.matrixWorld),
      );

      from.copy(offset).applyQuaternion(rotation).normalize();
      to.subVectors(position, parent.position).normalize();

      if (from.lengthSq() === 0 || to.lengthSq() === 0) {
        continue;
      }

      turn.setFromUnitVectors(from, to);

      parentRotation
        .setFromRotationMatrix(
          rotationOf.extractRotation(bone.parent.matrixWorld),
        )
        .invert();

      bone.quaternion
        .copy(rotation)
        .premultiply(turn)
        .premultiply(parentRotation);

      bone.updateWorldMatrix(false, false);
    }
  }
}
