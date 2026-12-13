import {
  type Bone,
  MixBlend,
  MixDirection,
  type Slot,
  type Spine,
  Vector2,
} from "@esotericsoftware/spine-pixi-v7";

import type { MemorialLobbyPoint } from "@/lib/game-data/contract";
import {
  firstAnimation,
  idleAnimation,
  touchAnimationNames,
} from "@/lib/memorial-lobby/animations";
import { measureSlot } from "@/lib/memorial-lobby/framing";

// Cheek bones that can be dragged when the pinch doesn't re-wire the rig:
// `cheek_01` (Hikari), `Chin_L_Root` (S.Hiyori), but not a central `Chin`.
const CHEEK_BONE_RE = /cheek|chin.*root|root.*chin/i;

/**
 * Moves a bone by an offset given in skeleton space, converted into its
 * parent's space using the parent's transform from the previous frame.
 * Returns the local offset applied, so it can be undone.
 */
export function offsetBone(
  bone: Bone,
  offset: MemorialLobbyPoint,
): MemorialLobbyPoint {
  const parent = bone.parent;

  if (!parent) {
    return {
      x: 0,
      y: 0,
    };
  }

  const from = parent.worldToLocal(new Vector2(bone.worldX, bone.worldY));

  const to = parent.worldToLocal(
    new Vector2(bone.worldX + offset.x, bone.worldY + offset.y),
  );

  const applied = {
    x: to.x - from.x,
    y: to.y - from.y,
  };

  bone.x += applied.x;
  bone.y += applied.y;

  return applied;
}

/**
 * The finger art on the same side as the hand-follow bone (`R_hand_Pos2` →
 * `R_Finger_index_*`). P.Koyuki's interaction is triggered by touching
 * the finger she points at the viewer, not her fist.
 */
export function findFingerSlots(spine: Spine, hand: Bone) {
  const side = /^([lr])_/i.exec(hand.data.name)?.[1];

  if (!side) {
    return [];
  }

  const pattern = new RegExp(`^${side}_?finger_?index`, "i");

  return spine.skeleton.slots.filter((slot) => pattern.test(slot.data.name));
}

/** The average position of the given slots' current vertices. */
export function centroid(slots: Slot[]) {
  let x = 0;
  let y = 0;
  let count = 0;

  for (const slot of slots) {
    const measured = measureSlot(slot);

    if (!measured) {
      continue;
    }

    const { triangles } = measured;

    for (let i = 0; i < triangles.length; i += 2) {
      x += triangles[i];
      y += triangles[i + 1];
      count++;
    }
  }

  if (count === 0) {
    return null;
  }

  return {
    x: x / count,
    y: y / count,
  };
}

/**
 * Finds the bones a cheek pinch can stretch. Some pinch animations re-wire the
 * rig so the head follows a cheek/chin bone, by switching on a transform
 * constraint from `Touch_Point` to it (S.Fubuki's `R_Chin_Root`, Kei's
 * `L_chin_rot`); dragging that bone stretches the cheek and the head follows.
 * Otherwise, the cheek bones the face mesh is weighted to are dragged directly
 * (whichever is nearest the press).
 */
export function findCheekDragBones(spine: Spine, prefix: string): Bone[] {
  const { skeleton } = spine;

  const names = touchAnimationNames(prefix, "_M");

  const pinch = firstAnimation(spine, [
    ...names.loop,
    ...names.intro,
  ]);

  const idle = idleAnimation(skeleton.data);

  if (!pinch) {
    return [];
  }

  function mixes() {
    return skeleton.transformConstraints.map((c) => c.mixX);
  }

  skeleton.setToSetupPose();
  idle?.apply(skeleton, 0, 0, false, [], 1, MixBlend.setup, MixDirection.mixIn);

  const before = mixes();
  const animation = skeleton.data.findAnimation(pinch);

  animation?.apply(
    skeleton,
    0,
    animation.duration,
    false,
    [],
    1,
    MixBlend.replace,
    MixDirection.mixIn,
  );

  const after = mixes();

  skeleton.setToSetupPose();

  const fromTouchPoint = skeleton.transformConstraints.find(
    (c, i) =>
      switchedOn(before[i], after[i]) &&
      c.bones.some((b) => /^touch_point$/i.test(b.data.name)),
  );

  if (fromTouchPoint) {
    return [
      fromTouchPoint.target,
    ];
  }

  const head = skeleton.bones.find((b) =>
    /^touch_eye$/i.test(b.data.name),
  )?.parent;

  return skeleton.bones.filter(
    (b) => CHEEK_BONE_RE.test(b.data.name) && isDescendant(b, head),
  );
}

function switchedOn(from: number, to: number) {
  return from < 0.1 && to >= 0.5;
}

function isDescendant(bone: Bone, ancestor: Bone | null | undefined) {
  for (let b: Bone | null = bone.parent; b; b = b.parent) {
    if (b === ancestor) {
      return true;
    }
  }

  return false;
}

/**
 * Finds the bone a hand-follow interaction drags: a dedicated `HandFollow`
 * bone when the rig has one (Armed Aris), otherwise the hand bone that the
 * most constraints follow, which drives the arm (P.Koyuki).
 */
export function findHandFollowBone(spine: Spine) {
  const { skeleton } = spine;

  const dedicated = skeleton.bones.find((b) =>
    /^handfollow$/i.test(b.data.name),
  );

  if (dedicated) {
    return dedicated;
  }

  const followers = new Map<string, number>();

  for (const constraint of [
    ...skeleton.data.ikConstraints,
    ...skeleton.data.transformConstraints,
  ]) {
    const name = constraint.target.name;

    if (/hand/i.test(name)) {
      followers.set(name, (followers.get(name) ?? 0) + constraint.bones.length);
    }
  }

  let best: string | null = null;

  for (const [name, count] of followers) {
    if (!best || count > (followers.get(best) ?? 0)) {
      best = name;
    }
  }

  return best ? skeleton.findBone(best) : null;
}
