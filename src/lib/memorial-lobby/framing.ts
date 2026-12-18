import {
  BlendMode,
  type Bone,
  MeshAttachment,
  MixBlend,
  MixDirection,
  Physics,
  RegionAttachment,
  type Slot,
  type Spine,
} from "@esotericsoftware/spine-pixi-v7";
import * as PIXI from "pixi.js-v7";

import { idleAnimation } from "@/lib/memorial-lobby/animations";

// Memorial lobbies are optimized for a 4:3 view, so we frame the scene the
// same way regardless of the canvas aspect ratio.
export const SCENE_ASPECT = 4 / 3;

// The in-game camera: a fixed 2732x2048 (4:3) window in skeleton space. Lobby
// art is painted around it with varying margins (backdrops are centered on it
// and cover it, intro cinematics included), which is why framing by the
// backdrop alone can zoom or pan wrongly.
const CAMERA: View = {
  x: -1366,
  y: -1986,
  width: 2732,
  height: 2048,
};

// Bones that hold the backdrop and scenery (`BG`, `BG_Back`, `Background`,
// `Background_Layer`, `Back_Ground`, `back`, ...).
const BACKGROUND_BONE_RE = /^(bg|back_?ground|back$)/i;

// Cropped off each side of the backdrop to hide seams and transparent patches
// at its edges.
const FRAME_INSET = 0.05;

// The backdrop is the first layer drawn that's at least this large relative
// to the largest candidate; smaller early layers are props like windows.
const BACKDROP_MIN_AREA_RATIO = 0.4;

// Same-bone layers at least this wide (relative to the backdrop) are treated as
// parts of it, e.g. a sky, sea and sand split into separate images.
const BACKDROP_PART_MIN_WIDTH_RATIO = 0.9;

// Backdrops measure at least about 3100x1500 in every lobby checked, so
// anything much smaller is a prop picked by mistake.
const BACKDROP_MIN_WIDTH = 2400;
const BACKDROP_MIN_HEIGHT = 1400;

// Sample points per side when checking that a view is covered by backdrop.
const COVERAGE_SAMPLES = 9;

// Art that a widened frame shows must reach this far (relative to the frame's
// height) past its sides: textures fade out a little inside their meshes, so
// the canvas would show through as a dark line at the edge.
const WIDEN_EDGE_MARGIN = 0.01;

type Bounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

/** A region of the scene, in skeleton space. */
type View = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type MeasuredSlot = {
  slot: Slot;
  bounds: Bounds;
  /** World-space triangles (x, y per corner, three corners each). */
  triangles: number[];
};

function emptyBounds(): Bounds {
  return {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
  };
}

function isEmpty(bounds: Bounds) {
  return bounds.maxX <= bounds.minX || bounds.maxY <= bounds.minY;
}

function area(bounds: Bounds) {
  return (bounds.maxX - bounds.minX) * (bounds.maxY - bounds.minY);
}

export function measureSlot(slot: Slot): MeasuredSlot | null {
  const attachment = slot.getAttachment();

  if (!attachment || slot.color.a === 0) {
    return null;
  }

  const vertices: number[] = [];
  let indices: ArrayLike<number> = [];

  if (attachment instanceof RegionAttachment) {
    attachment.computeWorldVertices(slot, vertices, 0, 2);

    indices = [
      0,
      1,
      2,
      2,
      3,
      0,
    ];
  } else if (attachment instanceof MeshAttachment) {
    attachment.computeWorldVertices(
      slot,
      0,
      attachment.worldVerticesLength,
      vertices,
      0,
      2,
    );

    indices = attachment.triangles;
  } else {
    return null;
  }

  const bounds = emptyBounds();

  for (let i = 0; i < vertices.length; i += 2) {
    bounds.minX = Math.min(bounds.minX, vertices[i]);
    bounds.maxX = Math.max(bounds.maxX, vertices[i]);
    bounds.minY = Math.min(bounds.minY, vertices[i + 1]);
    bounds.maxY = Math.max(bounds.maxY, vertices[i + 1]);
  }

  if (isEmpty(bounds)) {
    return null;
  }

  const triangles: number[] = [];

  for (let i = 0; i < indices.length; i++) {
    triangles.push(vertices[indices[i] * 2], vertices[indices[i] * 2 + 1]);
  }

  return {
    slot,
    bounds,
    triangles,
  };
}

/**
 * Poses the skeleton at the start of its idle loop and measures each visible
 * attachment, in draw order (back to front). Lobbies often open with a long
 * cinematic (`Start_Idle_01`) that pans a virtual camera around, so the setup
 * pose isn't representative of what's on screen.
 */
function measureIdlePose(spine: Spine): MeasuredSlot[] {
  const { skeleton } = spine;
  const idle = idleAnimation(skeleton.data);

  skeleton.setToSetupPose();
  idle?.apply(skeleton, 0, 0, false, [], 1, MixBlend.setup, MixDirection.mixIn);
  skeleton.updateWorldTransform(Physics.update);

  const result: MeasuredSlot[] = [];

  for (const slot of skeleton.drawOrder) {
    const measured = measureSlot(slot);

    if (measured) {
      result.push(measured);
    }
  }

  // Hand the pose back to the animation state.
  skeleton.setToSetupPose();

  return result;
}

function isUnderBackgroundBone(slot: Slot) {
  for (let bone: Bone | null = slot.bone; bone; bone = bone.parent) {
    if (BACKGROUND_BONE_RE.test(bone.data.name)) {
      return true;
    }
  }

  return false;
}

function union(boundsList: Bounds[]) {
  const result = emptyBounds();

  for (const b of boundsList) {
    result.minX = Math.min(result.minX, b.minX);
    result.minY = Math.min(result.minY, b.minY);
    result.maxX = Math.max(result.maxX, b.maxX);
    result.maxY = Math.max(result.maxY, b.maxY);
  }

  return result;
}

function findBackdropWith(
  measured: MeasuredSlot[],
  {
    anyBone,
  }: {
    anyBone: boolean;
  },
) {
  const candidates = measured.filter(
    ({ slot }) =>
      slot.data.blendMode === BlendMode.Normal &&
      (anyBone || isUnderBackgroundBone(slot)),
  );

  // Some lobbies tile copies of the backdrop side by side for scrolling; the
  // one on screen is the one spanning the skeleton's origin.
  const anchored = candidates.filter(
    ({ bounds }) => bounds.minX <= 0 && bounds.maxX >= 0,
  );

  const pool = anchored.length > 0 ? anchored : candidates;

  const largestArea = Math.max(0, ...pool.map(({ bounds }) => area(bounds)));

  function isLarge(bounds: Bounds) {
    return area(bounds) >= largestArea * BACKDROP_MIN_AREA_RATIO;
  }

  const backdrop = pool.find(({ bounds }) => isLarge(bounds));

  if (!backdrop) {
    return null;
  }

  // Parts of the backdrop share its bone. When the bone isn't a background
  // bone, it may hold other scenery too, so only large layers count.
  const width = backdrop.bounds.maxX - backdrop.bounds.minX;

  return pool.filter(
    ({ slot, bounds }) =>
      slot.bone === backdrop.slot.bone &&
      (anyBone
        ? isLarge(bounds)
        : bounds.maxX - bounds.minX >= width * BACKDROP_PART_MIN_WIDTH_RATIO),
  );
}

function isPlausibleBackdrop(parts: MeasuredSlot[] | null) {
  if (!parts) {
    return false;
  }

  const bounds = union(parts.map(({ bounds }) => bounds));

  return (
    bounds.maxX - bounds.minX >= BACKDROP_MIN_WIDTH &&
    bounds.maxY - bounds.minY >= BACKDROP_MIN_HEIGHT
  );
}

/**
 * Finds the backdrop: the back-most large image under a background bone.
 * Only normally blended attachments count; light overlays are often larger
 * than the screen but use additive or multiply blending. Some rigs keep the
 * backdrop on other bones (D.Mutsuki's `full`), so when that finds nothing
 * backdrop-sized, any bone is considered. Expects `measured` in draw order.
 */
function findBackdrop(measured: MeasuredSlot[]) {
  const onBackgroundBone = findBackdropWith(measured, {
    anyBone: false,
  });

  if (isPlausibleBackdrop(onBackgroundBone)) {
    return onBackgroundBone;
  }

  const onAnyBone = findBackdropWith(measured, {
    anyBone: true,
  });

  if (isPlausibleBackdrop(onAnyBone)) {
    return onAnyBone;
  }

  return onBackgroundBone ?? onAnyBone;
}

function isInTriangle(x: number, y: number, t: number[], i: number): boolean {
  const d1 =
    (x - t[i + 2]) * (t[i + 1] - t[i + 3]) - (t[i] - t[i + 2]) * (y - t[i + 3]);

  const d2 =
    (x - t[i + 4]) * (t[i + 3] - t[i + 5]) -
    (t[i + 2] - t[i + 4]) * (y - t[i + 5]);

  const d3 =
    (x - t[i]) * (t[i + 5] - t[i + 1]) - (t[i + 4] - t[i]) * (y - t[i + 1]);

  const negative = d1 < 0 || d2 < 0 || d3 < 0;
  const positive = d1 > 0 || d2 > 0 || d3 > 0;

  return !(negative && positive);
}

function isCovered(x: number, y: number, art: MeasuredSlot[]) {
  return art.some(({ bounds, triangles }) => {
    if (
      x < bounds.minX ||
      x > bounds.maxX ||
      y < bounds.minY ||
      y > bounds.maxY
    ) {
      return false;
    }

    for (let i = 0; i < triangles.length; i += 6) {
      if (isInTriangle(x, y, triangles, i)) {
        return true;
      }
    }

    return false;
  });
}

/**
 * Shrinks a centered view until a grid of points across it all land on some
 * art, so no empty canvas shows. Backdrop images aren't always rectangles
 * (D.Mutsuki and S.Hiyori are painted with a tilted composition on irregular
 * meshes), so their bounding box can include empty corners.
 */
function shrinkToCoverage(view: View, art: MeasuredSlot[]): View {
  const cx = view.x + view.width / 2;
  const cy = view.y + view.height / 2;

  function covers(scale: number) {
    for (let i = 0; i < COVERAGE_SAMPLES; i++) {
      for (let j = 0; j < COVERAGE_SAMPLES; j++) {
        const x = cx + (i / (COVERAGE_SAMPLES - 1) - 0.5) * view.width * scale;
        const y = cy + (j / (COVERAGE_SAMPLES - 1) - 0.5) * view.height * scale;

        if (!isCovered(x, y, art)) {
          return false;
        }
      }
    }

    return true;
  }

  if (covers(1)) {
    return view;
  }

  // Binary search for the largest covered scale; give up below half size.
  let low = 0.5;
  let high = 1;

  if (!covers(low)) {
    return view;
  }

  for (let step = 0; step < 12; step++) {
    const mid = (low + high) / 2;

    if (covers(mid)) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return {
    x: cx - (view.width * low) / 2,
    y: cy - (view.height * low) / 2,
    width: view.width * low,
    height: view.height * low,
  };
}

/**
 * Picks the region to show for lobbies without scene data (those use the
 * prefab's camera): the game's usual fixed camera when the lobby's art covers
 * it (all lobbies checked do, intros included). Otherwise falls back to
 * framing the backdrop: background skeletons first, then the main one, then
 * everything in the main skeleton.
 */
export function measureFrame(main: Spine, backgrounds: Spine[]) {
  const mainMeasured = measureIdlePose(main);
  const backgroundMeasured = backgrounds.flatMap(measureIdlePose);

  const art = [
    ...backgroundMeasured,
    ...mainMeasured,
  ].filter(({ slot }) => slot.data.blendMode === BlendMode.Normal);

  if (shrinkToCoverage(CAMERA, art) === CAMERA) {
    return new PIXI.Rectangle(CAMERA.x, CAMERA.y, CAMERA.width, CAMERA.height);
  }

  const backdrop =
    findBackdrop(backgroundMeasured) ?? findBackdrop(mainMeasured);

  const bounds = union((backdrop ?? mainMeasured).map(({ bounds }) => bounds));

  if (isEmpty(bounds)) {
    return null;
  }

  // Crop the (inset) backdrop to a centered view with the scene's aspect
  // ratio, then make sure that view doesn't run past the painted art.
  const insetX = (bounds.maxX - bounds.minX) * FRAME_INSET;
  const insetY = (bounds.maxY - bounds.minY) * FRAME_INSET;
  const innerWidth = bounds.maxX - bounds.minX - insetX * 2;
  const innerHeight = bounds.maxY - bounds.minY - insetY * 2;
  const width = Math.min(innerWidth, innerHeight * SCENE_ASPECT);
  const height = width / SCENE_ASPECT;

  const view = {
    x: (bounds.minX + bounds.maxX) / 2 - width / 2,
    y: (bounds.minY + bounds.maxY) / 2 - height / 2,
    width,
    height,
  };

  const covered = backdrop ? shrinkToCoverage(view, art) : view;

  return new PIXI.Rectangle(
    covered.x,
    covered.y,
    covered.width,
    covered.height,
  );
}

function toScenePoint(spine: Spine, x: number, y: number) {
  const scaledX = x * spine.scale.x;
  const scaledY = y * spine.scale.y;
  const cos = Math.cos(spine.rotation);
  const sin = Math.sin(spine.rotation);

  return {
    x: spine.position.x + cos * scaledX - sin * scaledY,
    y: spine.position.y + sin * scaledX + cos * scaledY,
  };
}

function toScene(spine: Spine, measured: MeasuredSlot[]): MeasuredSlot[] {
  return measured.map(({ slot, bounds, triangles }) => {
    const corners = [
      toScenePoint(spine, bounds.minX, bounds.minY),
      toScenePoint(spine, bounds.maxX, bounds.minY),
      toScenePoint(spine, bounds.minX, bounds.maxY),
      toScenePoint(spine, bounds.maxX, bounds.maxY),
    ];

    const xs = corners.map((corner) => corner.x);
    const ys = corners.map((corner) => corner.y);
    const sceneTriangles: number[] = [];

    for (let i = 0; i < triangles.length; i += 2) {
      const point = toScenePoint(spine, triangles[i], triangles[i + 1]);

      sceneTriangles.push(point.x, point.y);
    }

    return {
      slot,
      bounds: {
        minX: Math.min(...xs),
        minY: Math.min(...ys),
        maxX: Math.max(...xs),
        maxY: Math.max(...ys),
      },
      triangles: sceneTriangles,
    };
  });
}

// Inset like `measureFrame`'s backdrop: the edges often have seams, haze or a
// dark rim from the empty canvas.
function findInsetBackdrop(spines: Spine[], measured: MeasuredSlot[][]) {
  let widest: Bounds | null = null;

  for (const [idx, spine] of spines.entries()) {
    const parts = findBackdrop(measured[idx]);

    if (!parts || !isPlausibleBackdrop(parts)) {
      continue;
    }

    const bounds = union(toScene(spine, parts).map((part) => part.bounds));

    if (!widest || bounds.maxX - bounds.minX > widest.maxX - widest.minX) {
      widest = bounds;
    }
  }

  if (!widest) {
    return null;
  }

  const { minX, maxX } = widest;
  const inset = (maxX - minX) * FRAME_INSET;

  return {
    minX: minX + inset,
    maxX: maxX - inset,
  };
}

// Shows the art painted beside the game's 4:3 camera, as phones wider than
// 4:3 do, as far as the art covers the frame's height.
export function widenFrame(
  frame: PIXI.Rectangle,
  aspect: number,
  spines: Spine[],
): PIXI.Rectangle {
  const visible = spines.filter((spine) => spine.visible);
  const measured = visible.map(measureIdlePose);
  const cx = frame.x + frame.width / 2;
  const backdrop = findInsetBackdrop(visible, measured);

  const target = Math.min(
    frame.height * aspect,
    backdrop
      ? Math.min(cx - backdrop.minX, backdrop.maxX - cx) * 2
      : Number.POSITIVE_INFINITY,
  );

  if (target <= frame.width) {
    return frame;
  }

  const art = visible.flatMap((spine, idx) =>
    toScene(
      spine,
      measured[idx].filter(
        ({ slot }) => slot.data.blendMode === BlendMode.Normal,
      ),
    ),
  );

  const margin = frame.height * WIDEN_EDGE_MARGIN;

  function covers(width: number) {
    for (let i = 0; i < COVERAGE_SAMPLES; i++) {
      for (let j = 0; j < COVERAGE_SAMPLES; j++) {
        const x =
          cx + (i / (COVERAGE_SAMPLES - 1) - 0.5) * (width + margin * 2);
        const y = frame.y + (j / (COVERAGE_SAMPLES - 1)) * frame.height;

        if (!isCovered(x, y, art)) {
          return false;
        }
      }
    }

    return true;
  }

  let low = frame.width;
  let high = target;

  if (covers(high)) {
    low = high;
  }

  for (let step = 0; step < 12 && low < high; step++) {
    const mid = (low + high) / 2;

    if (covers(mid)) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return new PIXI.Rectangle(cx - low / 2, frame.y, low, frame.height);
}
