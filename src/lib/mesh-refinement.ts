import type { SimpleMesh } from "pixi.js-v7";

const MAX_LEVELS = 3;

// Typed arrays are what it holds, but its type for them is an older one.
type PixiArray = SimpleMesh["vertices"];

/** Vertices are x, y pairs. The added ones follow the original ones. */
export type MeshRefinement = {
  originalCount: number;
  vertices: Float32Array;

  /** The two vertices each added one is halfway between. */
  parents: Uint16Array;
};

function getLongestEdge(vertices: ArrayLike<number>, indices: number[]) {
  let longest = 0;

  for (let i = 0; i < indices.length; i += 3) {
    for (let side = 0; side < 3; side++) {
      const from = indices[i + side] * 2;
      const to = indices[i + ((side + 1) % 3)] * 2;

      longest = Math.max(
        longest,
        Math.hypot(
          vertices[from] - vertices[to],
          vertices[from + 1] - vertices[to + 1],
        ),
      );
    }
  }

  return longest;
}

function splitTriangles(
  indices: number[],
  parents: number[],
  originalCount: number,
) {
  const midpoints = new Map<string, number>();
  const split: number[] = [];

  function getMidpoint(a: number, b: number) {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    const known = midpoints.get(key);

    if (known !== undefined) {
      return known;
    }

    const index = originalCount + parents.length / 2;

    parents.push(a, b);
    midpoints.set(key, index);

    return index;
  }

  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];

    const ab = getMidpoint(a, b);
    const bc = getMidpoint(b, c);
    const ca = getMidpoint(c, a);

    split.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }

  return split;
}

export function placeAddedVertices(
  values: Float32Array,
  { originalCount, parents }: Pick<MeshRefinement, "originalCount" | "parents">,
) {
  for (let i = 0; i < parents.length; i += 2) {
    const target = originalCount * 2 + i;
    const a = parents[i] * 2;
    const b = parents[i + 1] * 2;

    values[target] = (values[a] + values[b]) / 2;
    values[target + 1] = (values[a + 1] + values[b + 1]) / 2;
  }
}

/**
 * Splits a mesh's triangles until their sides are short enough to bend. Looks
 * the same until the added vertices are moved.
 */
export function refineMesh(mesh: SimpleMesh, maxEdge: number): MeshRefinement {
  const originalCount = mesh.vertices.length / 2;
  const parents: number[] = [];

  let indices = Array.from(mesh.geometry.getIndex().data);
  let edge = getLongestEdge(mesh.vertices, indices);

  for (let level = 0; level < MAX_LEVELS && edge > maxEdge; level++) {
    indices = splitTriangles(indices, parents, originalCount);
    edge /= 2;
  }

  const refinement = {
    originalCount,
    vertices: new Float32Array(originalCount * 2 + parents.length),
    parents: new Uint16Array(parents),
  };

  const uvs = new Float32Array(refinement.vertices.length);

  uvs.set(mesh.uvBuffer.data);
  placeAddedVertices(uvs, refinement);

  refinement.vertices.set(mesh.vertices);
  mesh.vertices = refinement.vertices as unknown as PixiArray;
  mesh.uvBuffer.update(uvs as unknown as PixiArray);

  mesh.geometry
    .getIndex()
    .update(new Uint16Array(indices) as unknown as PixiArray);

  // Pixi batches small meshes, and doesn't notice that its shader never got the
  // texture's place in the atlas once a mesh gets too big for that.
  const { uvMatrix } = mesh.material;

  uvMatrix.update();
  mesh.material.uniforms.uTextureMatrix = uvMatrix.mapCoord;

  return refinement;
}
