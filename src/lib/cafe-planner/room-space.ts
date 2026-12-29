import { Matrix4, Plane, Quaternion, Vector2, Vector3 } from "three";
import {
  FLOOR_SIZE,
  placedRect,
  type Spot,
  WALL_HEIGHT,
} from "@/lib/cafe-planner/layout";
import type { CafePiece, CafeSurface } from "@/lib/game-data/contract";

export const CELL = 0.6;

export const ROOM = FLOOR_SIZE * CELL;

export const WALL = WALL_HEIGHT * CELL;

/** How close to the walls students can be carried. */
export const CARRY_MARGIN = 0.3;

export const DEGREE = Math.PI / 180;

// Just enough to keep flat things from flickering through each other
const RUG_HEIGHT = 0.005;

export const SUN_DIRECTION = new Vector3(0.6, 1.2, 0.1).normalize();

const UP = new Vector3(0, 1, 0);

export const SURFACE_PLANES: Record<CafeSurface, Plane> = {
  floor: new Plane(new Vector3(0, 1, 0), 0),
  left: new Plane(new Vector3(0, 0, -1), 0),
  right: new Plane(new Vector3(1, 0, 0), 0),
};

/** The left wall goes along x, and the right one along -z. */
export function surfacePoint(
  surface: CafeSurface,
  x: number,
  y: number,
  lift = 0,
) {
  if (surface === "left") {
    return new Vector3(x * CELL, y * CELL, -lift);
  }

  if (surface === "right") {
    return new Vector3(lift, y * CELL, -x * CELL);
  }

  return new Vector3(x * CELL, lift, -y * CELL);
}

export function toCells(surface: CafeSurface, point: Vector3) {
  if (surface === "left") {
    return new Vector2(point.x / CELL, point.y / CELL);
  }

  if (surface === "right") {
    return new Vector2(-point.z / CELL, point.y / CELL);
  }

  return new Vector2(point.x / CELL, -point.z / CELL);
}

export function floorCell(x: number, z: number) {
  return {
    x: Math.floor(x / CELL),
    y: Math.floor(-z / CELL),
  };
}

export function turnAround(degrees: number) {
  return new Quaternion().setFromAxisAngle(UP, degrees * DEGREE);
}

export function pieceMatrix(piece: CafePiece, spot: Spot) {
  const { x, y, width, depth } = placedRect(piece, spot);

  const position = surfacePoint(
    spot.surface,
    x + width / 2,
    y + depth / 2,
    piece.kind === "rug" ? RUG_HEIGHT : 0,
  );

  const rotation = turnAround(spot.surface === "left" ? 90 : -spot.rotation);

  return new Matrix4().compose(position, rotation, new Vector3(1, 1, 1));
}
