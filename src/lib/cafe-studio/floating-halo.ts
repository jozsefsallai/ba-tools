import { Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import type { HaloMotion } from "@/lib/game-data/contract";

/** The motion's strengths are per frame of the game. */
const FRAME_RATE = 60;

function share(strength: number, delta: number) {
  return 1 - (1 - strength) ** (delta * FRAME_RATE);
}

/**
 * Makes a halo trail behind the head as it moves. It does so within the student's own space, so
 * walking and being carried around don't leave it behind.
 */
export class FloatingHalo {
  private readonly restPosition: Vector3;
  private readonly restRotation: Quaternion;
  private readonly min: Vector3;
  private readonly max: Vector3;

  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();

  private isPlaced = false;

  constructor(
    private readonly root: Object3D,
    private readonly halo: Object3D,
    private readonly motion: HaloMotion,
  ) {
    this.min = new Vector3(...motion.min);
    this.max = new Vector3(...motion.max);
    this.restPosition = halo.position.clone().clamp(this.min, this.max);
    this.restRotation = halo.quaternion.clone();
  }

  /** For when the student's pose jumps. */
  reset() {
    this.isPlaced = false;
  }

  update(delta: number) {
    const head = this.headMatrix();
    const headRotation = new Quaternion();

    head.decompose(new Vector3(), headRotation, new Vector3());

    const position = this.restPosition.clone().applyMatrix4(head);
    const rotation = headRotation.clone().multiply(this.restRotation);

    this.position.lerp(
      position,
      this.isPlaced ? share(this.motion.position, delta) : 1,
    );

    this.rotation.slerp(
      rotation,
      this.isPlaced ? share(this.motion.rotation, delta) : 1,
    );

    this.isPlaced = true;

    this.halo.position
      .copy(this.position)
      .applyMatrix4(head.clone().invert())
      .clamp(this.min, this.max);

    // Not in the game, where quick moves can take halos through the hair
    this.halo.position.setLength(
      Math.max(this.halo.position.length(), this.restPosition.length()),
    );

    this.halo.quaternion.copy(headRotation.invert()).multiply(this.rotation);
    this.position.copy(this.halo.position).applyMatrix4(head);
  }

  private headMatrix() {
    const matrix = new Matrix4();

    for (
      let node = this.halo.parent;
      node && node !== this.root;
      node = node.parent
    ) {
      node.updateMatrix();
      matrix.premultiply(node.matrix);
    }

    return matrix;
  }
}
